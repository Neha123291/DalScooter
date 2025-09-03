import React from 'react';

const BookingConfirmation = ({ setCurrentPage, submittedBooking }) => {
  // mock data as fallback
  const bookingDetails = submittedBooking || {
    id: 'BK004',
    bikeType: 'eBike',
    date: '2025-07-16',
    startTime: '10:00',
    duration: '2 hours',
    accessCode: 'AC3456',
    totalCost: '$24',
    status: 'confirmed'
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-teal-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="flex justify-center mb-6">
            <div className="bg-green-100 p-3 rounded-full">
              <svg className="h-8 w-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
              </svg>
            </div>
          </div>
          <h2 className="text-3xl font-extrabold text-gray-900 mb-4">
            Booking Confirmed!
          </h2>
          <p className="text-gray-600">
            Your bike has been successfully reserved
          </p>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Booking Details</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-gray-600">Booking ID:</span>
              <span className="font-semibold text-gray-900">{bookingDetails.id}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Bike Type:</span>
              <span className="font-semibold text-gray-900">{bookingDetails.bikeType}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Date:</span>
              <span className="font-semibold text-gray-900">{bookingDetails.date}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Start Time:</span>
              <span className="font-semibold text-gray-900">{bookingDetails.startTime}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-600">Duration:</span>
              <span className="font-semibold text-gray-900">{bookingDetails.duration}</span>
            </div>
            <div className="border-t pt-3">
              <div className="flex justify-between">
                <span className="text-gray-600">Access Code:</span>
                <span className="font-bold text-emerald-600 text-lg">{bookingDetails.accessCode}</span>
              </div>
            </div>
            <div className="border-t pt-3">
              <div className="flex justify-between">
                <span className="text-gray-600">Total Cost:</span>
                <span className="font-bold text-gray-900 text-lg">{bookingDetails.totalCost}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 p-4 bg-emerald-50 rounded-lg">
            <h4 className="font-semibold text-emerald-800 mb-2">Important Notes:</h4>
            <ul className="text-sm text-emerald-700 space-y-1">
              <li>• Please arrive 5 minutes before your start time</li>
              <li>• Use the access code to unlock your bike</li>
              <li>• Payment will be collected in person</li>
              <li>• Return the bike to the same location</li>
            </ul>
          </div>

          <div className="mt-6 space-y-3">
            <button
              onClick={() => setCurrentPage('dashboard')}
              className="w-full bg-gradient-to-r from-emerald-600 to-cyan-600 text-white py-2 rounded-lg font-medium hover:shadow-lg transition-all"
            >
              Go to Dashboard
            </button>
            <button
              onClick={() => setCurrentPage('home')}
              className="w-full border border-gray-300 text-gray-700 py-2 rounded-lg font-medium hover:border-emerald-600 hover:text-emerald-600 transition-all"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookingConfirmation;
