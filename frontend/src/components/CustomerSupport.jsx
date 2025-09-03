import React, { useState } from 'react';
import { MessageCircle, Send, HelpCircle } from 'lucide-react';
import { submitCustomerConcern } from '../config/api';
import { showNotification } from './SuccessNotification';

const CustomerSupport = ({ loggedInUser }) => {
  // Form state management
  const [formData, setFormData] = useState({
    bookingReference: '',
    subject: '',
    message: '',
    category: 'general',
    priority: 'medium'
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Available support categories with descriptions
  const categories = [
    { value: 'battery', label: 'Battery Issues', description: 'Battery not charging, draining fast' },
    { value: 'access', label: 'Access Problems', description: 'Unlock codes, app issues' },
    { value: 'mechanical', label: 'Mechanical Issues', description: 'Brakes, steering, seat adjustment' },
    { value: 'billing', label: 'Billing Questions', description: 'Charges, refunds, payment issues' },
    { value: 'safety', label: 'Safety Concerns', description: 'Unsafe conditions, accidents' },
    { value: 'general', label: 'General Support', description: 'Other questions or feedback' }
  ];

  // Priority levels with visual styling
  const priorities = [
    { value: 'low', label: 'Low', color: 'text-green-700 bg-green-100' },
    { value: 'medium', label: 'Medium', color: 'text-yellow-700 bg-yellow-100' },
    { value: 'high', label: 'High', color: 'text-orange-700 bg-orange-100' },
    { value: 'urgent', label: 'Urgent', color: 'text-red-700 bg-red-100' }
  ];

  // Handle form input changes
  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Submit customer support concern
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validate required fields
    if (!formData.bookingReference || !formData.subject || !formData.message) {
      showNotification('Please fill in all required fields.', 'error');
      return;
    }

    setIsSubmitting(true);

    try {
      // Determine customer ID from logged in user
      let customerId = 'unknown-customer';
      
      if (loggedInUser?.userId) {
        customerId = loggedInUser.userId;
      } else if (loggedInUser?.email) {
        customerId = loggedInUser.email;
      }
      
      // Prepare concern data for API submission
      const concernData = {
        bookingReference: formData.bookingReference.trim(),
        customerId: customerId,
        message: `${formData.subject}\n\n${formData.message}`,
        priority: formData.priority,
        category: formData.category
      };

      console.log('Submitting concern data:', concernData);
      
      // Submit to backend API
      const result = await submitCustomerConcern(concernData);
      
      console.log('Submit concern result:', result);
      
      if (result.success) {
        // Show success notification and reset form
        showNotification('Your concern has been submitted successfully! Our support team will respond within 24 hours.', 'success');
        
        setFormData({
          bookingReference: '',
          subject: '',
          message: '',
          category: 'general',
          priority: 'medium'
        });
      } else {
        // Handle specific error cases
        let errorMessage = result.error || 'Submission failed. Please try again.';
        
        if (result.error && typeof result.error === 'string') {
          if (result.error.includes('Booking reference not found')) {
            errorMessage = 'Booking reference not found. Please check your booking ID and try again.';
          } else if (result.error.includes('Unauthorized')) {
            errorMessage = 'You can only submit concerns for your own bookings. Please verify your booking reference.';
          } else if (result.error.includes('endpoint not found')) {
            errorMessage = 'Support service is temporarily unavailable. Please try again later.';
          }
        }
        
        console.error('Concern submission error:', errorMessage);
        showNotification(errorMessage, 'error');
      }
    } catch (error) {
      showNotification('An unexpected error occurred. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-8">
      {/* Header section */}
      <div className="flex items-center space-x-3 mb-6">
        <MessageCircle className="h-8 w-8 text-emerald-600" />
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Customer Support</h2>
          <p className="text-gray-600">Submit your concerns and get help from our support team</p>
        </div>
      </div>

      {/* Support form */}
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Booking reference input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Booking Reference <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="bookingReference"
              value={formData.bookingReference}
              onChange={handleInputChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              placeholder="Enter your booking reference"
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              Enter the booking reference from your confirmation email
            </p>
          </div>

          {/* Category selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Issue Category
            </label>
            <select
              name="category"
              value={formData.category}
              onChange={handleInputChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            >
              {categories.map(cat => (
                <option key={cat.value} value={cat.value}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Subject input */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Subject <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="subject"
              value={formData.subject}
              onChange={handleInputChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              placeholder="Brief description of your issue"
              required
            />
          </div>

          {/* Priority selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Priority Level
            </label>
            <select
              name="priority"
              value={formData.priority}
              onChange={handleInputChange}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            >
              {priorities.map(priority => (
                <option key={priority.value} value={priority.value}>
                  {priority.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Message textarea */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Detailed Message <span className="text-red-500">*</span>
          </label>
          <textarea
            name="message"
            rows="5"
            value={formData.message}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            placeholder="Please describe your issue in detail. Include any error messages, steps you took, and what you expected to happen."
            required
          />
        </div>

        {/* Category information display */}
        <div className="bg-gray-50 p-4 rounded-lg">
          <div className="flex items-start space-x-3">
            <HelpCircle className="h-5 w-5 text-gray-500 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-gray-700">About your selected category:</p>
              <p className="text-sm text-gray-600 mt-1">
                {categories.find(cat => cat.value === formData.category)?.description}
              </p>
            </div>
          </div>
        </div>

        {/* Form footer with submit button */}
        <div className="flex items-center justify-between pt-4">
          <div className="text-sm text-gray-600">
            <p>Response time: Usually within 4-24 hours</p>
            <p>Updates will be sent to: <span className="font-medium">{loggedInUser?.email || 'No email found'}</span></p>
          </div>
          
          <button
            type="submit"
            disabled={isSubmitting}
            className={`flex items-center space-x-2 px-6 py-3 rounded-lg font-medium transition-colors ${
              isSubmitting
                ? 'bg-gray-400 text-gray-700 cursor-not-allowed'
                : 'bg-gradient-to-r from-emerald-600 to-cyan-600 text-white hover:shadow-lg'
            }`}
          >
            {isSubmitting ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                <span>Submitting...</span>
              </>
            ) : (
              <>
                <Send className="h-4 w-4" />
                <span>Submit Issue</span>
              </>
            )}
          </button>
        </div>
      </form>

      {/* Help information section */}
      <div className="mt-8 p-4 bg-blue-50 rounded-lg border border-blue-200">
        <h3 className="text-sm font-medium text-blue-800 mb-2">Tips for faster resolution:</h3>
        <ul className="text-sm text-blue-700 space-y-1">
          <li>Include your exact booking reference number</li>
          <li>Describe what you were trying to do when the issue occurred</li>
          <li>Mention any error messages you saw</li>
          <li>For urgent safety issues, also call our emergency line: (555) 123-4567</li>
        </ul>
      </div>
    </div>
  );
};

export default CustomerSupport;
