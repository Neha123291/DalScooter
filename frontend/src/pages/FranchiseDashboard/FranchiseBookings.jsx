import React, { useState, useEffect } from 'react';
import { bookingService } from '../../services/bookingService';

const FranchiseBookings = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [franchiseId, setFranchiseId] = useState(null);

  useEffect(() => {
    // Get franchise ID from auth context or user session
    const getCurrentUserFranchiseId = () => {
      // TODO: Replace with actual auth context implementation
      // For now, return a test franchise ID
      return 'test-franchise-123';
    };

    const userFranchiseId = getCurrentUserFranchiseId();
    setFranchiseId(userFranchiseId);
  }, []);

  useEffect(() => {
    if (franchiseId) {
      loadFranchiseBookings();
    }
  }, [franchiseId]);

  const loadFranchiseBookings = async () => {
    try {
      setLoading(true);
      const result = await bookingService.getFranchiseBookings(franchiseId);
      setBookings(result.bookings || []);
    } catch (err) {
      console.error('Error loading franchise bookings:', err);
      setError('Failed to load franchise bookings');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      await bookingService.cancelBooking(bookingId);
      // Reload bookings after cancellation
      await loadFranchiseBookings();
    } catch (err) {
      console.error('Error cancelling booking:', err);
      setError('Failed to cancel booking');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'ACTIVE':
        return 'bg-green-100 text-green-800';
      case 'CANCELLED':
        return 'bg-red-100 text-red-800';
      case 'COMPLETED':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-8">
        <div className="text-center">Loading franchise bookings...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-8">
        <div className="text-red-600">Error: {error}</div>
        <button 
          onClick={loadFranchiseBookings}
          className="mt-4 px-4 py-2 bg-emerald-600 text-white rounded-lg"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Franchise Bookings</h2>
        <div className="text-sm text-gray-500">
          Franchise ID: {franchiseId}
        </div>
      </div>
      
      {bookings.length === 0 ? (
        <div className="text-center text-gray-500 py-8">
          No bookings found for this franchise.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full table-auto border-collapse">
            <thead className="bg-gray-50">
              <tr>
                {['Booking ID', 'User ID', 'Bike Type', 'Start Time', 'End Time', 'Duration', 'Status', 'Access Code', 'Actions'].map((heading) => (
                  <th key={heading} className="px-4 py-2 border text-left text-sm text-gray-700">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => (
                <tr key={booking.bookingId} className="hover:bg-gray-50">
                  <td className="px-4 py-2 border font-mono text-sm">{booking.bookingId}</td>
                  <td className="px-4 py-2 border text-sm">{booking.userId}</td>
                  <td className="px-4 py-2 border">
                    {booking.bikeDetails?.name || booking.bikeId || 'Unknown'}
                  </td>
                  <td className="px-4 py-2 border text-sm">
                    {new Date(booking.startTime).toLocaleString()}
                  </td>
                  <td className="px-4 py-2 border text-sm">
                    {new Date(booking.endTime).toLocaleString()}
                  </td>
                  <td className="px-4 py-2 border">
                    {booking.durationHours ? `${booking.durationHours} hours` : 'N/A'}
                  </td>
                  <td className="px-4 py-2 border">
                    <span className={`px-2 py-1 rounded text-xs ${getStatusColor(booking.status)}`}>
                      {booking.status}
                    </span>
                  </td>
                  <td className="px-4 py-2 border font-mono text-sm">{booking.accessCode}</td>
                  <td className="px-4 py-2 border">
                    {booking.status === 'ACTIVE' && (
                      <button
                        onClick={() => handleCancelBooking(booking.bookingId)}
                        className="px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700"
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      
      <div className="mt-6 text-sm text-gray-600">
        <p><strong>Total Bookings:</strong> {bookings.length}</p>
        <p><strong>Active Bookings:</strong> {bookings.filter(b => b.status === 'ACTIVE').length}</p>
        <p><strong>Cancelled Bookings:</strong> {bookings.filter(b => b.status === 'CANCELLED').length}</p>
      </div>
    </div>
  );
};

export default FranchiseBookings; 