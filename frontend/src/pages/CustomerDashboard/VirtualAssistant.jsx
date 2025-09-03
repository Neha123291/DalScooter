import React from 'react';

const VirtualAssistant = ({ loggedInUser }) => (
  <div className="bg-white rounded-xl shadow-lg p-8">
    <h2 className="text-2xl font-bold text-gray-900 mb-6">Virtual Assistant</h2>
    <p className="text-gray-700 mb-4">
      Hello {loggedInUser?.name}! How can I help you today?
    </p>
    <div className="space-y-4">
      {['Get Booking Details', 'Navigation Help', 'Report Issue'].map((item, idx) => (
        <button key={idx} className="w-full border p-4 rounded-lg hover:border-emerald-500 text-left">
          {item}
        </button>
      ))}
    </div>
    <div className="flex mt-6 space-x-2">
      <input
        type="text"
        className="flex-1 px-4 py-2 border rounded-lg"
        placeholder="Type your question..."
      />
      <button className="bg-emerald-600 text-white px-4 py-2 rounded-lg">Send</button>
    </div>
  </div>
);

export default VirtualAssistant;
