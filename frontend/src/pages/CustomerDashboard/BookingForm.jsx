import React, { useState } from 'react';
import { createBooking } from '../../config/api';
import { authUtils } from '../../config/api';

const BookingForm = ({ setCurrentPage, setSubmittedBooking }) => {
  const [bookingForm, setBookingForm] = useState({
    bikeType: '',
    date: '',
    duration: '',
    startTime: ''
  });
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // Get current user
      const currentUser = authUtils.getCurrentUser();
      if (!currentUser) {
        setError('Please log in to create a booking');
        setLoading(false);
        return;
      }

      // Calculate start and end times
      const startDateTime = new Date(`${bookingForm.date}T${bookingForm.startTime}`);
      const endDateTime = new Date(startDateTime.getTime() + (parseInt(bookingForm.duration) * 60 * 60 * 1000));

      // Prepare booking data for API 
      const bookingData = {
        userId: currentUser.email, // Always send email address for user identification
        bikeType: bookingForm.bikeType, // Send bike type
        startTime: startDateTime.toISOString(),
        endTime: endDateTime.toISOString(),
        duration: parseInt(bookingForm.duration),
        accessCode: Math.random().toString(36).substr(2, 4).toUpperCase()
      };



      // Call the API to create booking
      const result = await createBooking(bookingData);

      if (result.success) {
        // Format booking data for confirmation page
        const formattedBooking = {
          id: result.data.booking.bookingId,
          bikeType: bookingForm.bikeType,
          date: bookingForm.date,
          startTime: bookingForm.startTime,
          duration: `${bookingForm.duration} hour(s)`,
          accessCode: result.data.booking.accessCode,
          totalCost: `$${(bookingForm.bikeType === 'eBike' ? 12 : 
                          bookingForm.bikeType === 'Gyroscooter' ? 15 : 18) * parseInt(bookingForm.duration)}`,
          status: 'confirmed',
          bookingDetails: result.data.booking
        };

        setSubmittedBooking(formattedBooking);
        setCurrentPage('booking-confirmation');
      } else {
        setError(result.error || 'Failed to create booking');
      }
    } catch (error) {
      setError(error.message || 'An error occurred while creating your booking');
    } finally {
      setLoading(false);
    }
  };



  return (
    <div className="bg-white rounded-xl shadow-lg p-8">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Book Your Ride</h2>
      
      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}
      

      
      <form onSubmit={handleBookingSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Bike Type</label>
            <select
              value={bookingForm.bikeType}
              onChange={(e) => setBookingForm({ ...bookingForm, bikeType: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              required
              disabled={loading}
            >
              <option value="">Select a bike type</option>
              <option value="eBike">eBike - $12/hour</option>
              <option value="Gyroscooter">Gyroscooter - $15/hour</option>
              <option value="Segway">Segway - $18/hour</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Date</label>
            <input
              type="date"
              value={bookingForm.date}
              onChange={(e) => setBookingForm({ ...bookingForm, date: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              required
              disabled={loading}
              min={new Date().toISOString().split('T')[0]} // Prevent booking in the past
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Start Time</label>
            <input
              type="time"
              value={bookingForm.startTime}
              onChange={(e) => setBookingForm({ ...bookingForm, startTime: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              required
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Duration</label>
            <select
              value={bookingForm.duration}
              onChange={(e) => setBookingForm({ ...bookingForm, duration: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              required
              disabled={loading}
            >
              <option value="">Select duration</option>
              <option value="1">1 hour</option>
              <option value="2">2 hours</option>
              <option value="3">3 hours</option>
              <option value="4">4 hours</option>
              <option value="6">6 hours</option>
              <option value="8">8 hours (Full day)</option>
            </select>
          </div>
        </div>

        <div className="bg-emerald-50 p-4 rounded-lg">
          <h3 className="text-lg font-semibold text-emerald-800 mb-2">Booking Summary</h3>
          {bookingForm.bikeType && bookingForm.duration && (
            <div className="text-emerald-700">
              <p>Bike: {bookingForm.bikeType}</p>
              <p>Duration: {bookingForm.duration} hour(s)</p>
              <p>
                Estimated Cost: $
                {(bookingForm.bikeType === 'eBike'
                  ? 12
                  : bookingForm.bikeType === 'Gyroscooter'
                  ? 15
                  : 18) * parseInt(bookingForm.duration || 0)}
              </p>
            </div>
          )}
        </div>

        <div className="flex space-x-4">
          <button
            type="submit"
            disabled={loading}
            className={`flex-1 py-3 rounded-lg font-semibold transition-all ${
              loading 
                ? 'bg-gray-400 cursor-not-allowed' 
                : 'bg-gradient-to-r from-emerald-600 to-cyan-600 text-white hover:shadow-lg'
            }`}
          >
            {loading ? 'Creating Booking...' : 'Book Now'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default BookingForm;
