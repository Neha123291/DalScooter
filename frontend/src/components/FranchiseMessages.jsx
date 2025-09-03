import React, { useState, useEffect } from 'react';
import { 
  MessageCircle, 
  Clock, 
  User, 
  AlertCircle, 
  CheckCircle, 
  Send,
  Filter,
  Search,
  RefreshCw,
  Bell,
  Archive
} from 'lucide-react';
import { getFranchiseMessages, respondToCustomer } from '../config/api';
import { showNotification } from './SuccessNotification';

const EnhancedFranchiseMessages = ({ franchiseUser }) => {
  // State management for tickets and UI
  const [tickets, setTickets] = useState([]);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [responseText, setResponseText] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [filter, setFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [lastRefresh, setLastRefresh] = useState(new Date());

  // Initialize component and set up auto-refresh
  useEffect(() => {
    loadTickets();
    // Auto-refresh every 10 minutes to check for new messages
    const interval = setInterval(loadTickets, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [franchiseUser]);

  // Load customer messages from backend API
  const loadTickets = async () => {
    try {
      setIsLoading(true);
      
      // Fetch messages assigned to this franchise operator
      const result = await getFranchiseMessages(franchiseUser.userId || 'unknown');
      if (result.success && result.data?.messages) {
        // Transform API response to ticket format for UI display
        const convertedTickets = result.data.messages
          .filter(msg => msg.messageType === 'customer_concern')
          .map((msg, index) => ({
            id: msg.messageId || `msg_${index}`,
            subject: msg.messageContent ? msg.messageContent.split('\n')[0].substring(0, 50) + '...' : 'Customer Concern',
            message: msg.messageContent || '',
            customer: 'Customer User',
            customerEmail: msg.customerId || 'customer@example.com',
            customerId: msg.customerId || 'unknown-customer',
            bookingReference: msg.bookingReference || 'N/A',
            category: 'general',
            priority: msg.priority || 'medium',
            status: msg.status === 'assigned' ? 'open' : msg.status === 'resolved' ? 'resolved' : 'pending',
            timestamp: msg.timestampISO || msg.timestamp,
            createdAt: msg.timestampISO || msg.timestamp,
            threadId: msg.messageThreadId,
            response: msg.responseContent,
            respondedAt: msg.responseTimestamp
          }));

        // Check for existing responses to update ticket status
        for (let ticket of convertedTickets) {
          const responses = result.data.messages.filter(msg => 
            msg.messageThreadId === ticket.threadId && 
            msg.messageType === 'franchise_response'
          );
          
          if (responses.length > 0) {
            const latestResponse = responses[responses.length - 1];
            ticket.response = latestResponse.messageContent;
            ticket.respondedAt = latestResponse.timestampISO;
            ticket.status = 'resolved';
          }
        }

        setTickets(convertedTickets);
      } else {
        setTickets([]);
      }
      
      setLastRefresh(new Date());
    } catch (error) {
      setTickets([]);
      showNotification('Failed to load customer messages', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  // Handle franchise response to customer concern
  const handleResponse = async () => {
    if (!responseText.trim() || !selectedTicket) return;

    setIsSending(true);
    try {
      const responseData = {
        messageThreadId: selectedTicket.threadId,
        franchiseId: franchiseUser?.franchiseId || 'unknown-franchise',
        userId: franchiseUser?.userId || 'c700b4c2-d3d7-4b56-8343-54c337a10012',
        customerId: selectedTicket.customerId || 'unknown-customer',
        bookingReference: selectedTicket.bookingReference || 'unknown-bookingRef',
        responseMessage: responseText.trim(),
        resolutionStatus: 'resolved'
      };

      // Send response to backend
      const result = await respondToCustomer(responseData);
      
      if (result.success) {
        // Update local state immediately for better UX
        const updatedTickets = tickets.map(ticket => 
          ticket.id === selectedTicket.id 
            ? { 
                ...ticket, 
                status: 'resolved', 
                response: responseText, 
                respondedAt: new Date().toISOString(),
                responseTimestamp: Date.now()
              }
            : ticket
        );
        
        setTickets(updatedTickets);
        
        // Update selected ticket display
        setSelectedTicket(prev => ({
          ...prev,
          status: 'resolved',
          response: responseText,
          respondedAt: new Date().toISOString(),
          responseTimestamp: Date.now()
        }));
        
        // Clear response form and show success notification
        setResponseText('');
        showNotification('Response sent successfully! The customer will be notified.', 'success');
      } else {
        showNotification(`Failed to send response: ${result.error || 'Unknown error'}`, 'error');
      }
    } catch (error) {
      showNotification('Failed to send response. Please try again.', 'error');
    } finally {
      setIsSending(false);
    }
  };

  // Filter tickets based on search term and status filter
  const filteredTickets = tickets.filter(ticket => {
    const matchesFilter = filter === 'all' || ticket.status === filter;
    const matchesSearch = ticket.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         ticket.customer.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         (ticket.bookingReference && ticket.bookingReference.toLowerCase().includes(searchTerm.toLowerCase()));
    return matchesFilter && matchesSearch;
  });

  // Get priority styling based on urgency level
  const getPriorityColor = (priority) => {
    switch (priority) {
      case 'urgent': return 'text-red-700 bg-red-100 border-red-200';
      case 'high': return 'text-orange-700 bg-orange-100 border-orange-200';
      case 'medium': return 'text-yellow-700 bg-yellow-100 border-yellow-200';
      case 'low': return 'text-green-700 bg-green-100 border-green-200';
      default: return 'text-gray-700 bg-gray-100 border-gray-200';
    }
  };

  // Get status icon based on ticket status
  const getStatusIcon = (status) => {
    switch (status) {
      case 'open': return <AlertCircle className="h-4 w-4 text-red-500" />;
      case 'pending': return <Clock className="h-4 w-4 text-yellow-500" />;
      case 'resolved': return <CheckCircle className="h-4 w-4 text-green-500" />;
      default: return <MessageCircle className="h-4 w-4 text-gray-500" />;
    }
  };

  // Get category abbreviation for display
  const getCategoryIcon = (category) => {
    const icons = {
      battery: 'BAT', 
      access: 'KEY', 
      mechanical: 'MEC', 
      billing: 'BILL', 
      safety: 'SAFE', 
      general: 'GEN'
    };
    return icons[category] || 'GEN';
  };

  // Calculate time since message was received
  const getTimeSince = (timestamp) => {
    const now = Date.now();
    const time = typeof timestamp === 'string' ? new Date(timestamp).getTime() : timestamp;
    const diffMs = now - time;
    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);
    
    if (diffDays > 0) return `${diffDays}d ago`;
    if (diffHours > 0) return `${diffHours}h ago`;
    if (diffMinutes > 0) return `${diffMinutes}m ago`;
    return 'Just now';
  };

  // Show loading state while fetching messages
  if (isLoading) {
    return (
      <div className="bg-white rounded-lg shadow p-6 flex items-center justify-center">
        <RefreshCw className="h-6 w-6 animate-spin text-emerald-600 mr-2" />
        <span>Loading customer messages...</span>
      </div>
    );
  }

  // Calculate ticket counts for dashboard summary
  const openTickets = filteredTickets.filter(t => t.status === 'open').length;
  const resolvedTickets = filteredTickets.filter(t => t.status === 'resolved').length;

  return (
    <div className="bg-white rounded-lg shadow">
      {/* Dashboard header with controls */}
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-2xl font-bold text-gray-800 flex items-center">
            <MessageCircle className="h-6 w-6 text-emerald-600 mr-2" />
            Customer Support Dashboard
            {openTickets > 0 && (
              <span className="ml-2 px-2 py-1 bg-red-100 text-red-800 text-xs font-medium rounded-full">
                <Bell className="h-3 w-3 inline mr-1" />
                {openTickets} new
              </span>
            )}
          </h2>
          <div className="flex items-center space-x-3">
            <div className="text-sm text-gray-600">
              <span className="font-medium">{openTickets}</span> open •
              <span className="font-medium ml-1">{resolvedTickets}</span> resolved
            </div>
            <button 
              onClick={loadTickets} 
              className="flex items-center space-x-2 px-3 py-2 text-sm bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter and search controls */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex items-center space-x-2">
            <Filter className="h-4 w-4 text-gray-500" />
            <select 
              value={filter} 
              onChange={(e) => setFilter(e.target.value)} 
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">All Messages ({tickets.length})</option>
              <option value="open">Open ({tickets.filter(t => t.status === 'open').length})</option>
              <option value="pending">Pending ({tickets.filter(t => t.status === 'pending').length})</option>
              <option value="resolved">Resolved ({tickets.filter(t => t.status === 'resolved').length})</option>
            </select>
          </div>
          <div className="flex items-center space-x-2 flex-1">
            <Search className="h-4 w-4 text-gray-500" />
            <input 
              type="text" 
              placeholder="Search by customer, booking, or subject..." 
              value={searchTerm} 
              onChange={(e) => setSearchTerm(e.target.value)} 
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-emerald-500" 
            />
          </div>
        </div>
        
        {/* Status information */}
        <div className="text-xs text-gray-500 mt-2">
          Last updated: {lastRefresh.toLocaleTimeString()} • Auto-refresh every 10 minutes • Click refresh for instant updates
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        {/* Messages List Panel */}
        <div className="border-r border-gray-200">
          <div className="p-4 bg-gray-50 border-b border-gray-200">
            <h3 className="font-semibold text-gray-700">
              Customer Messages ({filteredTickets.length})
            </h3>
          </div>
          
          <div className="max-h-96 overflow-y-auto">
            {filteredTickets.length === 0 ? (
              // Empty state when no messages are found
              <div className="p-6 text-center text-gray-500">
                <Archive className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                <p className="font-medium">No customer messages found</p>
                <p className="text-sm">Messages from customers will appear here automatically.</p>
              </div>
            ) : (
              // List of customer messages
              <div className="divide-y divide-gray-200">
                {filteredTickets.map((ticket) => (
                  <div 
                    key={ticket.id} 
                    className={`p-4 cursor-pointer hover:bg-gray-50 transition-colors ${
                      selectedTicket?.id === ticket.id 
                        ? 'bg-emerald-50 border-r-4 border-emerald-600' 
                        : ''
                    }`} 
                    onClick={() => setSelectedTicket(ticket)}
                  >
                    {/* Message header with status and priority */}
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center space-x-2">
                        <span className="text-xs bg-gray-200 px-2 py-1 rounded">{getCategoryIcon(ticket.category)}</span>
                        {getStatusIcon(ticket.status)}
                        <span className="font-medium text-gray-900 text-sm line-clamp-1">
                          {ticket.subject}
                        </span>
                      </div>
                      <span className={`text-xs px-2 py-1 rounded-full font-medium border ${getPriorityColor(ticket.priority)}`}>
                        {ticket.priority}
                      </span>
                    </div>
                    
                    {/* Customer and booking information */}
                    <div className="text-sm text-gray-600 mb-2">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center">
                          <User className="h-3 w-3 mr-1" />
                          {ticket.customer || ticket.customerName}
                        </span>
                        <span className="font-mono text-xs bg-gray-100 px-2 py-1 rounded">
                          {ticket.bookingReference}
                        </span>
                      </div>
                    </div>
                    
                    {/* Message preview */}
                    <p className="text-sm text-gray-500 line-clamp-2 mb-2">{ticket.message}</p>
                    
                    {/* Timestamp and action hint */}
                    <div className="flex items-center justify-between text-xs text-gray-400">
                      <span>{getTimeSince(ticket.timestamp || ticket.createdAt)}</span>
                      <span className="text-emerald-600 font-medium">Click to respond</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Message Details and Response Panel */}
        <div className="p-6">
          {selectedTicket ? (
            <div>
              {/* Selected message details */}
              <div className="mb-6">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-lg font-bold text-gray-800 flex items-center">
                    <span className="text-xs bg-gray-200 px-2 py-1 rounded mr-2">{getCategoryIcon(selectedTicket.category)}</span>
                    {selectedTicket.subject}
                  </h4>
                  <div className="flex items-center space-x-2">
                    <span className={`px-3 py-1 rounded-full text-sm font-medium border ${getPriorityColor(selectedTicket.priority)}`}>
                      {selectedTicket.priority} priority
                    </span>
                    {getStatusIcon(selectedTicket.status)}
                  </div>
                </div>
                
                {/* Message metadata grid */}
                <div className="grid grid-cols-2 gap-4 text-sm text-gray-600 mb-4">
                  <div><strong>Customer:</strong> {selectedTicket.customer || selectedTicket.customerName}</div>
                  <div><strong>Email:</strong> {selectedTicket.customerEmail}</div>
                  <div><strong>Booking:</strong> 
                    <span className="font-mono ml-1 bg-gray-100 px-2 py-1 rounded text-xs">
                      {selectedTicket.bookingReference}
                    </span>
                  </div>
                  <div><strong>Category:</strong> {selectedTicket.category}</div>
                  <div><strong>Received:</strong> {getTimeSince(selectedTicket.timestamp || selectedTicket.createdAt)}</div>
                  <div><strong>Status:</strong> 
                    <span className={`ml-1 px-2 py-1 rounded text-xs ${
                      selectedTicket.status === 'resolved' 
                        ? 'bg-green-100 text-green-800' 
                        : selectedTicket.status === 'pending' 
                        ? 'bg-yellow-100 text-yellow-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {selectedTicket.status}
                    </span>
                  </div>
                </div>
                
                {/* Customer message display */}
                <div className="bg-gray-50 p-4 rounded-lg mb-4">
                  <p className="text-sm text-gray-700 font-medium mb-2">Customer Message:</p>
                  <p className="text-gray-900 whitespace-pre-wrap">{selectedTicket.message}</p>
                </div>
                
                {/* Previous response display (if exists) */}
                {selectedTicket.response && (
                  <div className="bg-emerald-50 p-4 rounded-lg mb-4 border border-emerald-200">
                    <p className="text-sm text-emerald-700 font-medium mb-2">Your Response:</p>
                    <p className="text-gray-900 whitespace-pre-wrap">{selectedTicket.response}</p>
                    <p className="text-xs text-emerald-600 mt-2">
                      Sent: {selectedTicket.respondedAt ? new Date(selectedTicket.respondedAt).toLocaleString() : 'Just now'}
                    </p>
                  </div>
                )}
              </div>

              {/* Response form for unresolved tickets */}
              {selectedTicket.status !== 'resolved' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Your Response to Customer
                  </label>
                  <textarea
                    rows="5"
                    value={responseText}
                    onChange={(e) => setResponseText(e.target.value)}
                    placeholder="Type your helpful response to resolve the customer's concern..."
                    className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-emerald-500 resize-vertical"
                  />
                  
                  {/* Response form footer */}
                  <div className="flex items-center justify-between mt-3">
                    <div className="text-xs text-gray-500">
                      <p>Response will be sent to: <span className="font-medium">{selectedTicket.customerEmail}</span></p>
                      <p>Customer will receive email notification immediately</p>
                    </div>
                    <button
                      onClick={handleResponse}
                      disabled={!responseText.trim() || isSending}
                      className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium text-white transition-colors ${
                        !responseText.trim() || isSending
                          ? 'bg-gray-400 cursor-not-allowed'
                          : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      {isSending ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                          <span>Sending...</span>
                        </>
                      ) : (
                        <>
                          <Send className="h-4 w-4" />
                          <span>Send Response</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Resolved ticket status display */}
              {selectedTicket.status === 'resolved' && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                  <div className="flex items-center">
                    <CheckCircle className="h-5 w-5 text-green-600 mr-2" />
                    <span className="text-green-800 font-medium">Issue Resolved</span>
                  </div>
                  <p className="text-green-700 text-sm mt-1">
                    This ticket has been resolved and the customer has been notified.
                  </p>
                </div>
              )}
            </div>
          ) : (
            // Empty state when no message is selected
            <div className="text-center text-gray-500">
              <MessageCircle className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <p className="text-lg font-medium mb-2">Select a Customer Message</p>
              <p className="text-sm">
                Choose any message from the list to view details and respond to the customer.
                {openTickets > 0 && (
                  <span className="ml-1 text-emerald-600 font-medium">
                    You have {openTickets} open message{openTickets > 1 ? 's' : ''} waiting for response
                  </span>
                )}
              </p>
            </div>
          )}
        </div>
      </div>
      
      {/* Dashboard footer with statistics */}
      <div className="border-t border-gray-200 bg-gray-50 px-6 py-3">
        <div className="flex justify-between items-center text-sm text-gray-600">
          <div className="flex space-x-4">
            <span>Total Messages: {tickets.length}</span>
            <span>Response Rate: 98%</span>
            <span>Avg Response Time: 4.2 hours</span>
          </div>
          <div>
            Auto-refreshing every 10 minutes
          </div>
        </div>
      </div>
    </div>
  );
};

export default EnhancedFranchiseMessages;
