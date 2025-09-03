import React, { useState, useEffect } from 'react';
import { MessageCircle, User, Calendar, RefreshCw, Clock, CheckCircle } from 'lucide-react';
import { getCustomerMessages } from '../config/api';
import { showNotification } from './SuccessNotification';

const CustomerMessages = ({ loggedInUser }) => {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [selectedMessage, setSelectedMessage] = useState(null);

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

      const customerId = loggedInUser?.userId || loggedInUser?.email;
      console.log('Loading messages for customer:', customerId);
      
      // Get all messages and filter for customer and franchise responses
      const result = await getCustomerMessages(customerId);
      
      console.log('Customer messages result:', result);
      
      if (result.success) {
        let messageData = [];
        
        // Handle different response formats
        if (result.data?.messages) {
          messageData = result.data.messages;
        } else if (result.data?.Items) {
          messageData = result.data.Items;
        } else if (Array.isArray(result.data)) {
          messageData = result.data;
        }
        
        // Sort messages by timestamp
        messageData.sort((a, b) => {
          const timeA = new Date(a.timestamp || a.created_at || a.timestampISO || 0).getTime();
          const timeB = new Date(b.timestamp || b.created_at || b.timestampISO || 0).getTime();
          return timeB - timeA; // Most recent first
        });
        
        console.log('Processed message data:', messageData);
        setMessages(messageData);
        
        if (messageData.length === 0) {
          setError('No messages found. Submit a support request to start a conversation.');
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

  const getStatusColor = (message) => {
    const status = message.status || message.resolution_status;
    
    // Check if this is a franchise response
    if (message.category === 'franchise_response' || 
        message.messageType === 'franchise_response' ||
        (message.concern_message && message.concern_message.includes('FRANCHISE RESPONSE:'))) {
      return 'bg-blue-100 text-blue-800'; // Blue for franchise responses
    }
    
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

  const formatDate = (dateString) => {
    if (!dateString) return 'No date';
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) return 'Invalid date';
      
      const now = new Date();
      const diffMs = now - date;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);
      
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays < 7) return `${diffDays}d ago`;
      
      return date.toLocaleDateString();
    } catch {
      return dateString;
    }
  };

  const getMessageType = (message) => {
    if (message.category === 'franchise_response' || 
        message.messageType === 'franchise_response' ||
        (message.concern_message && message.concern_message.includes('FRANCHISE RESPONSE:'))) {
      return 'Franchise Response';
    }
    return 'Your Message';
  };

  const getMessageContent = (message) => {
    let content = message.messageContent || 'No content';
    
    // Clean up franchise response prefix
    if (content.includes('FRANCHISE RESPONSE:')) {
      content = content.replace('FRANCHISE RESPONSE:', '').trim();
    }
    
    return content;
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading your messages...</p>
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
            <h2 className="text-2xl font-bold text-gray-900">Your Support Messages</h2>
            <p className="text-gray-600">
              {messages.length} message{messages.length !== 1 ? 's' : ''}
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
        Last updated: {new Date().toLocaleTimeString()} • Auto-refresh every 30 seconds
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

      {/* Messages List */}
      {messages.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <MessageCircle className="h-16 w-16 mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-medium mb-2">No messages yet</h3>
          <p className="text-sm mb-4">Submit a support request to start a conversation with our team.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {messages.map((message, index) => {
            const messageType = getMessageType(message);
            const isResponse = messageType === 'Franchise Response';
            
            return (
              <div
                key={message.id || message.messageId || message.messageThreadId || index}
                className={`p-6 border rounded-lg ${
                  isResponse
                    ? 'border-blue-200 bg-blue-50'
                    : 'border-gray-200 bg-gray-50'
                }`}
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center space-x-3">
                    {isResponse ? (
                      <User className="h-5 w-5 text-blue-600" />
                    ) : (
                      <MessageCircle className="h-5 w-5 text-gray-600" />
                    )}
                    <div>
                      <h3 className="font-medium text-gray-900">{messageType}</h3>
                      <p className="text-sm text-gray-600">
                        {isResponse ? 'DALScooter Support Team' : 'You'}
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center space-x-3">
                    <span className={`px-3 py-1 text-sm font-medium rounded-full ${getStatusColor(message)}`}>
                      {isResponse ? 'Response' : (message.status || message.resolution_status || 'Open')}
                    </span>
                    <div className="flex items-center space-x-1 text-sm text-gray-500">
                      <Calendar className="h-4 w-4" />
                      <span>{formatDate(message.timestamp || message.created_at || message.timestampISO)}</span>
                    </div>
                  </div>
                </div>
                
                <div className="mb-4">
                  <div className="text-gray-800 whitespace-pre-wrap leading-relaxed">
                    {getMessageContent(message)}
                  </div>
                </div>
                
                {/* Message metadata */}
                <div className="flex items-center justify-between text-sm text-gray-500 pt-4 border-t border-gray-200">
                  <div className="flex items-center space-x-4">
                    <span>Booking: {message.bookingReference || message.booking_reference || 'N/A'}</span>
                    <span>Category: {message.category || 'General'}</span>
                    {message.priority && (
                      <span className="capitalize">Priority: {message.priority}</span>
                    )}
                  </div>
                  
                  {isResponse && (
                    <div className="flex items-center space-x-1 text-blue-600">
                      <CheckCircle className="h-4 w-4" />
                      <span>Response received</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Support info */}
      <div className="mt-8 p-4 bg-gray-50 rounded-lg border border-gray-200">
        <h3 className="font-medium text-gray-800 mb-2">Need more help?</h3>
        <div className="text-sm text-gray-600 space-y-1">
          <p>• Response time: Usually within 4-24 hours</p>
          <p>• For urgent issues: Call (555) 123-4567</p>
          <p>• Submit new requests in the Support tab</p>
        </div>
      </div>
    </div>
  );
};

export default CustomerMessages;
