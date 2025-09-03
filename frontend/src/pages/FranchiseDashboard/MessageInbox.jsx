import React, { useState, useEffect } from 'react';
import { MessageCircle, User, Calendar, AlertTriangle, RefreshCw, Send, CheckCircle } from 'lucide-react';
import { getFranchiseMessages, getThreadMessages, respondToCustomer } from '../../config/api';
import { showNotification } from '../../components/SuccessNotification';

const MessageInbox = ({ loggedInUser }) => {
  const [messages, setMessages] = useState([]);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [threadMessages, setThreadMessages] = useState([]);
  const [responseText, setResponseText] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [responding, setResponding] = useState(false);
  const [error, setError] = useState(null);

  // Load messages on component mount
  useEffect(() => {
    loadMessages();
  }, [loggedInUser]);

  // Auto-refresh messages every 30 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      refreshMessages();
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  const loadMessages = async (showLoader = true) => {
    try {
      if (showLoader) setLoading(true);
      setError(null);

      // Get franchise ID from logged in user
      let franchiseId = loggedInUser?.userId || loggedInUser?.email || 'unknown-franchise';
      
      console.log('Loading messages for franchise:', franchiseId);
      console.log('Logged in user:', loggedInUser);
      
      // Test multiple methods to get messages
      console.log('Testing message retrieval...');
      
      const result = await getFranchiseMessages(franchiseId);
      
      console.log('getFranchiseMessages result:', result);
      
      if (result.success) {
        let messageData = [];
        
        // Handle different response formats
        if (result.data?.messages) {
          messageData = result.data.messages;
        } else if (result.data?.Items) {
          messageData = result.data.Items;
        } else if (Array.isArray(result.data)) {
          messageData = result.data;
        } else {
          console.log('Unexpected data format:', result.data);
          messageData = [];
        }
        
        console.log('Processed message data:', messageData);
        setMessages(messageData);
        
        if (messageData.length === 0) {
          // Try a test to see if the API is working at all
          console.log('No messages found. Testing API connectivity...');
          
          // Debug functionality has been removed
          
          setError('No customer messages found. Messages will appear here when customers submit concerns. If you just submitted a test message, please wait a few minutes for it to process.');
        }
      } else {
        console.error('Failed to load messages:', result.error);
        setError(result.error || 'Failed to load messages');
        setMessages([]);
      }
    } catch (error) {
      console.error('Error loading messages:', error);
      setError('Failed to connect to message service');
      setMessages([]);
    } finally {
      if (showLoader) setLoading(false);
    }
  };

  const refreshMessages = async () => {
    setRefreshing(true);
    await loadMessages(false);
    setRefreshing(false);
  };

  const loadThreadMessages = async (threadId) => {
    try {
      console.log('Loading thread messages for:', threadId);
      
      const result = await getThreadMessages(threadId);
      
      if (result.success) {
        const threadData = result.data?.messages || result.data?.thread || [];
        console.log('Loaded thread messages:', threadData);
        setThreadMessages(Array.isArray(threadData) ? threadData : [threadData]);
      } else {
        console.error('Failed to load thread messages:', result.error);
        setThreadMessages([]);
      }
    } catch (error) {
      console.error('Error loading thread messages:', error);
      setThreadMessages([]);
    }
  };

  const handleMessageSelect = async (message) => {
    setSelectedMessage(message);
    setResponseText('');
    
    // Load thread messages if thread ID is available
    if (message.threadId || message.thread_id) {
      await loadThreadMessages(message.threadId || message.thread_id);
    } else {
      // If no thread, show the single message
      setThreadMessages([message]);
    }
  };

  const handleSendResponse = async () => {
    if (!responseText.trim() || !selectedMessage) {
      showNotification('Please enter a response message', 'error');
      return;
    }

    setResponding(true);

    try {
      // Determine franchise ID - try multiple ways to get a valid ID
      let franchiseId = loggedInUser?.userId || loggedInUser?.email;
      
      // Debug: Log the user info and message data
      console.log('Sending response with:', {
        selectedMessage,
        loggedInUser,
        franchiseId,
        responseText
      });
      
      const responseData = {
        threadId: selectedMessage.threadId || selectedMessage.thread_id || selectedMessage.messageThreadId || selectedMessage.id,
        franchiseId: franchiseId,
        responseMessage: responseText.trim(),
        resolutionStatus: 'in_progress'
      };

      console.log('Sending response:', responseData);

      const result = await respondToCustomer(responseData);

      if (result.success) {
        showNotification('Response sent successfully!', 'success');
        setResponseText('');
        
        // Refresh messages and thread
        await loadMessages(false);
        if (selectedMessage.threadId || selectedMessage.thread_id) {
          await loadThreadMessages(selectedMessage.threadId || selectedMessage.thread_id);
        }
      } else {
        console.error('Response failed:', result);
        let errorMessage = result.error || 'Failed to send response';
        
        // Handle specific error cases
        if (errorMessage.includes('Franchise operator not found')) {
          errorMessage = `Franchise operator not found. Please ensure you're logged in as a franchise user. Current ID: ${franchiseId}`;
        } else if (errorMessage.includes('Thread not found')) {
          errorMessage = 'Message thread not found. The conversation may have been deleted.';
        }
        
        showNotification(errorMessage, 'error');
      }
    } catch (error) {
      console.error('Error sending response:', error);
      showNotification('Failed to send response. Please try again.', 'error');
    } finally {
      setResponding(false);
    }
  };

  const markAsResolved = async () => {
    if (!selectedMessage) return;

    try {
      const responseData = {
        threadId: selectedMessage.threadId || selectedMessage.thread_id || selectedMessage.id,
        franchiseId: loggedInUser?.userId || loggedInUser?.email || 'unknown-franchise',
        responseMessage: 'Issue has been resolved.',
        resolutionStatus: 'resolved'
      };

      const result = await respondToCustomer(responseData);

      if (result.success) {
        showNotification('Message marked as resolved!', 'success');
        await loadMessages(false);
        
        // Update selected message status
        setSelectedMessage({
          ...selectedMessage,
          status: 'resolved',
          resolution_status: 'resolved'
        });
      } else {
        showNotification(result.error || 'Failed to mark as resolved', 'error');
      }
    } catch (error) {
      console.error('Error marking as resolved:', error);
      showNotification('Failed to mark as resolved', 'error');
    }
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'open':
      case 'new':
        return 'bg-yellow-100 text-yellow-800';
      case 'in_progress':
      case 'pending':
        return 'bg-blue-100 text-blue-800';
      case 'resolved':
      case 'closed':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority) => {
    switch (priority?.toLowerCase()) {
      case 'urgent':
        return 'bg-red-100 text-red-800';
      case 'high':
        return 'bg-orange-100 text-orange-800';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800';
      case 'low':
        return 'bg-green-100 text-green-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'No date';
    try {
      return new Date(dateString).toLocaleString();
    } catch {
      return dateString;
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading customer messages...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center space-x-3">
          <MessageCircle className="h-8 w-8 text-emerald-600" />
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Customer Support Dashboard</h2>
            <p className="text-gray-600">
              {messages.length} open • 0 resolved
            </p>
          </div>
        </div>
        
        <button
          onClick={refreshMessages}
          disabled={refreshing}
          className="flex items-center space-x-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Last updated info */}
      <p className="text-sm text-gray-500 mb-6">
        Last updated: {new Date().toLocaleTimeString()} • Auto-refresh every 10 minutes • Click refresh for instant updates
      </p>

      {error && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
          <p className="text-yellow-800">{error}</p>
          <button
            onClick={() => loadMessages()}
            className="mt-2 text-yellow-600 hover:text-yellow-800 font-medium underline"
          >
            Try again
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Messages List */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold text-gray-800">Customer Messages ({messages.length})</h3>
          
          {messages.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <MessageCircle className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p className="text-lg mb-2">No customer messages found</p>
              <p className="text-sm">Messages from customers will appear here automatically.</p>
            </div>
          ) : (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {messages.map((message, index) => (
                <div
                  key={message.id || message.threadId || message.thread_id || index}
                  className={`p-4 border rounded-lg cursor-pointer transition-all ${
                    selectedMessage?.id === message.id || selectedMessage === message
                      ? 'border-emerald-600 bg-emerald-50'
                      : 'border-gray-200 hover:bg-gray-50'
                  }`}
                  onClick={() => handleMessageSelect(message)}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center space-x-2">
                      <User className="h-4 w-4 text-gray-500" />
                      <span className="font-medium text-gray-900">
                        {message.customerName || message.customer_name || message.customerId || 'Customer'}
                      </span>
                    </div>
                    <div className="flex space-x-2">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${getStatusColor(message.status || message.resolution_status)}`}>
                        {message.status || message.resolution_status || 'Open'}
                      </span>
                      {message.priority && (
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${getPriorityColor(message.priority)}`}>
                          {message.priority}
                        </span>
                      )}
                    </div>
                  </div>
                  
                  <p className="text-sm font-medium text-gray-800 mb-1">
                    {message.subject || message.concern_message?.split('\n')[0] || 'Customer Concern'}
                  </p>
                  
                  <p className="text-xs text-gray-600 mb-2 line-clamp-2">
                    {message.preview || message.concern_message || message.message || 'No message content'}
                  </p>
                  
                  <div className="flex items-center justify-between text-xs text-gray-500">
                    <span className="flex items-center space-x-1">
                      <Calendar className="h-3 w-3" />
                      <span>{formatDate(message.createdAt || message.created_at || message.timestamp)}</span>
                    </span>
                    <span>
                      Booking: {message.bookingReference || message.booking_reference || 'N/A'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Message Details & Response */}
        <div>
          {selectedMessage ? (
            <div className="border border-gray-200 rounded-lg p-6">
              <div className="flex justify-between items-start mb-4">
                <h4 className="text-lg font-bold text-gray-800">Message Details</h4>
                <div className="flex space-x-2">
                  <span className={`px-3 py-1 text-sm font-medium rounded-full ${getStatusColor(selectedMessage.status || selectedMessage.resolution_status)}`}>
                    {selectedMessage.status || selectedMessage.resolution_status || 'Open'}
                  </span>
                  {selectedMessage.priority && (
                    <span className={`px-3 py-1 text-sm font-medium rounded-full ${getPriorityColor(selectedMessage.priority)}`}>
                      {selectedMessage.priority}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium text-gray-700">Customer:</span>
                    <p className="text-gray-600">{selectedMessage.customerName || selectedMessage.customer_name || selectedMessage.customerId || 'Unknown'}</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Booking Ref:</span>
                    <p className="text-gray-600">{selectedMessage.bookingReference || selectedMessage.booking_reference || 'N/A'}</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Date:</span>
                    <p className="text-gray-600">{formatDate(selectedMessage.createdAt || selectedMessage.created_at || selectedMessage.timestamp)}</p>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Category:</span>
                    <p className="text-gray-600">{selectedMessage.category || 'General'}</p>
                  </div>
                </div>

                <div>
                  <span className="font-medium text-gray-700">Message:</span>
                  <div className="mt-1 p-3 bg-gray-50 rounded-lg">
                    <p className="text-gray-800 whitespace-pre-wrap">
                      {selectedMessage.concern_message || selectedMessage.message || selectedMessage.subject || 'No message content'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Thread Messages */}
              {threadMessages.length > 1 && (
                <div className="mb-6">
                  <h5 className="font-medium text-gray-700 mb-3">Conversation History</h5>
                  <div className="space-y-3 max-h-48 overflow-y-auto">
                    {threadMessages.map((msg, idx) => (
                      <div key={idx} className={`p-3 rounded-lg ${msg.type === 'response' ? 'bg-blue-50 border-l-4 border-blue-400' : 'bg-gray-50 border-l-4 border-gray-400'}`}>
                        <div className="flex justify-between items-start mb-1">
                          <span className="text-sm font-medium text-gray-700">
                            {msg.type === 'response' ? 'Franchise Response' : 'Customer'}
                          </span>
                          <span className="text-xs text-gray-500">
                            {formatDate(msg.timestamp || msg.created_at)}
                          </span>
                        </div>
                        <p className="text-sm text-gray-800">{msg.message || msg.concern_message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Response Form */}
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Your Response
                  </label>
                  <textarea
                    value={responseText}
                    onChange={(e) => setResponseText(e.target.value)}
                    rows="4"
                    className="w-full border border-gray-300 rounded-lg p-3 focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
                    placeholder="Type your response to the customer..."
                    disabled={responding}
                  />
                </div>

                <div className="flex justify-between">
                  <button
                    onClick={markAsResolved}
                    disabled={responding || (selectedMessage.status || selectedMessage.resolution_status) === 'resolved'}
                    className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <CheckCircle className="h-4 w-4" />
                    <span>Mark as Resolved</span>
                  </button>

                  <button
                    onClick={handleSendResponse}
                    disabled={responding || !responseText.trim()}
                    className="flex items-center space-x-2 px-6 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {responding ? (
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
            </div>
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-500 border-2 border-dashed border-gray-300 rounded-lg">
              <div className="text-center">
                <MessageCircle className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                <p className="text-lg mb-2">Select a Customer Message</p>
                <p className="text-sm">Choose any message from the list to view details and respond to the customer.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Statistics Footer */}
      <div className="mt-8 p-4 bg-gray-50 rounded-lg border border-gray-200">
        <div className="grid grid-cols-4 gap-4 text-center">
          <div>
            <p className="text-2xl font-bold text-gray-900">{messages.length}</p>
            <p className="text-sm text-gray-600">Total Messages</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-yellow-600">
              {messages.filter(m => (m.status || m.resolution_status || 'open').toLowerCase() === 'open').length}
            </p>
            <p className="text-sm text-gray-600">Open Messages</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-blue-600">98%</p>
            <p className="text-sm text-gray-600">Response Rate</p>
          </div>
          <div>
            <p className="text-2xl font-bold text-green-600">4.2 hours</p>
            <p className="text-sm text-gray-600">Avg Response Time</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MessageInbox;