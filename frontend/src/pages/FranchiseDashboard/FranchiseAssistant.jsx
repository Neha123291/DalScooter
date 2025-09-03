import React, { useState } from 'react';
import { MessageCircle } from 'lucide-react';

const mockBookings = [
  { id: 'BK101', bike: 'eBike', duration: '2 hours' },
  { id: 'BK102', bike: 'Gyroscooter', duration: '1.5 hours' },
  { id: 'BK103', bike: 'Segway', duration: '3 hours' }
];

const FranchiseAssistant = () => {
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState('');

  const handleQuery = () => {
    const match = mockBookings.find(b => b.id.toLowerCase() === query.toLowerCase());

    if (match) {
      setResponse(`🔍 Booking ${match.id}: Bike - ${match.bike}, Duration - ${match.duration}`);
    } else {
      setResponse('❗ Booking reference not found. Please check and try again.');
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <div className="flex items-center space-x-3 mb-4">
        <MessageCircle className="h-6 w-6 text-emerald-600" />
        <h2 className="text-xl font-bold text-gray-800">Franchise Virtual Assistant</h2>
      </div>

      <p className="text-gray-600 mb-4">
        Enter a booking reference to retrieve the bike type and duration.
      </p>

      <div className="flex space-x-2 mb-4">
        <input
          type="text"
          placeholder="Enter booking ID e.g., BK101"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-emerald-500"
        />
        <button
          onClick={handleQuery}
          className="bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700"
        >
          Get Info
        </button>
      </div>

      {response && (
        <div className="bg-gray-100 p-4 rounded-lg text-gray-800 font-medium">
          {response}
        </div>
      )}
    </div>
  );
};

export default FranchiseAssistant;
