import React from 'react';
import { MessageCircle, ArrowRight } from 'lucide-react';

const VirtualAssistant = () => {
  const handleStartConversation = () => {
    window.dispatchEvent(new CustomEvent('openChatBubble'));
  };

  return (
    <section className="py-16 bg-gradient-to-br from-slate-50 to-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-12">
          <h3 className="text-3xl font-bold text-gray-900 mb-4">Need Help? Ask Our Virtual Assistant</h3>
          <p className="text-gray-600">Get instant answers to your questions about our services</p>
        </div>
        <div className="max-w-2xl mx-auto">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center space-x-3 mb-4">
              <MessageCircle className="h-8 w-8 text-emerald-600" />
              <span className="text-lg font-semibold text-gray-900">DAL Assistant</span>
            </div>
            <div className="space-y-4">
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-gray-700">Hi! I'm here to help you with navigation and basic information about DALScooter. What would you like to know?</p>
              </div>
              <div className="text-center">
                <button
                  onClick={handleStartConversation}
                  className="bg-emerald-600 text-white px-8 py-3 rounded-lg hover:bg-emerald-700 transition-colors font-medium inline-flex items-center space-x-2"
                >
                  <span>Start Conversation</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
                <p className="text-sm text-gray-500 mt-2">Click to begin chatting with our assistant</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default VirtualAssistant;
