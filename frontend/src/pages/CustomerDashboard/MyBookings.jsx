import React, { useState, useEffect } from 'react';
import { bookingService } from '../../services/bookingService';
import { authUtils } from '../../config/api';

const MyBookings = () => {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    // Get current user from authentication
    const getCurrentUserId = () => {
      const currentUser = authUtils.getCurrentUser();
      if (currentUser && currentUser.email) {
        // Use email directly 
        return currentUser.email;
      }
      return null;
    };

    const currentUserId = getCurrentUserId();
    if (currentUserId) {
      setUserId(currentUserId);
    } else {
      setError('Please log in to view your bookings');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (userId) {
      loadBookings();
    }
  }, [userId]);

  const loadBookings = async () => {
    try {
      setLoading(true);
      setError(null);
      const result = await bookingService.getUserBookings(userId);
      setBookings(result.bookings || []);
    } catch (err) {
      console.error('Error loading bookings:', err);
      setError('Failed to load bookings. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelBooking = async (bookingId) => {
    try {
      setLoading(true);
      await bookingService.cancelBooking(bookingId);
      await loadBookings(); // Refresh the list
    } catch (err) {
      console.error('Error cancelling booking:', err);
      setError('Failed to cancel booking. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = (booking) => {
    // Show booking details in a modal or alert
    const details = `
Booking Details:
- ID: ${booking.bookingId}
- Bike: ${booking.bikeDetails?.name || booking.bikeType}
- Date: ${new Date(booking.startTime).toLocaleDateString()}
- Time: ${new Date(booking.startTime).toLocaleTimeString()} - ${new Date(booking.endTime).toLocaleTimeString()}
- Duration: ${booking.durationHours} hours
- Rate: $${booking.bikeDetails?.hourlyRate}/hour
- Status: ${booking.status}
- Approval: ${booking.approvalStatus}
- Access Code: ${booking.accessCode}
- Location: ${booking.bikeDetails?.location}
    `;
    alert(details);
  };

  const handleCopyAccessCode = async (accessCode) => {
    try {
      await navigator.clipboard.writeText(accessCode);
     
      alert('Access code copied to clipboard!');
    } catch (err) {
      console.error('Error copying access code:', err);
      alert('Failed to copy access code. Please copy manually: ' + accessCode);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-8">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mx-auto"></div>
          <p className="mt-2 text-gray-600">Loading bookings...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-xl shadow-lg p-8">
        <div className="text-red-600 mb-4">{error}</div>
        <button 
          onClick={loadBookings}
          className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-lg p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold text-gray-900">My Bookings</h2>
        <button 
          onClick={loadBookings}
          className="px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
        >
          Refresh
        </button>
      </div>
      
      {bookings.length === 0 ? (
        <div className="text-center text-gray-500 py-8">
          <p className="text-lg mb-2">No bookings found</p>
          <p className="text-sm">Create your first booking to get started!</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full table-auto border-collapse">
            <thead className="bg-gray-50">
              <tr>
                {['Booking ID', 'Bike Type', 'Date', 'Duration', 'Status', 'Approval', 'Access Code', 'Actions'].map((heading) => (
                  <th key={heading} className="px-4 py-2 border text-left text-sm font-medium text-gray-700">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => (
                <tr key={booking.bookingId} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-2 border text-sm font-mono">{booking.bookingId}</td>
                  <td className="px-4 py-2 border">
                    <div>
                      <div className="font-medium">{booking.bikeType || booking.bikeId || 'Unknown'}</div>
                      {booking.bikeDetails && (
                        <div className="text-xs text-gray-500">
                          {booking.bikeDetails.name}
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2 border">
                    <div>
                      <div className="font-medium">{new Date(booking.startTime).toLocaleDateString()}</div>
                      <div className="text-xs text-gray-500">
                        {new Date(booking.startTime).toLocaleTimeString()} - {new Date(booking.endTime).toLocaleTimeString()}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2 border">
                    <div>
                      <div className="font-medium">{booking.durationHours ? `${booking.durationHours} hours` : 'N/A'}</div>
                      {booking.bikeDetails && (
                        <div className="text-xs text-gray-500">
                          ${booking.bikeDetails.hourlyRate}/hour
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-2 border">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      booking.status === 'ACTIVE' ? 'bg-green-100 text-green-800' :
                      booking.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                      booking.status === 'CANCELLED' ? 'bg-red-100 text-red-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {booking.status}
                    </span>
                  </td>
                  <td className="px-4 py-2 border">
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      booking.approvalStatus === 'APPROVED' ? 'bg-green-100 text-green-800' :
                      booking.approvalStatus === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                      booking.approvalStatus === 'REJECTED' ? 'bg-red-100 text-red-800' :
                      'bg-gray-100 text-gray-800'
                    }`}>
                      {booking.approvalStatus || 'N/A'}
                    </span>
                  </td>
                  <td className="px-4 py-2 border font-mono text-sm">{booking.accessCode}</td>
                  <td className="px-4 py-2 border">
                    <div className="flex gap-2">
                      {/* Cancel Action - Only for ACTIVE bookings */}
                      {booking.status === 'ACTIVE' && (
                        <button
                          onClick={() => handleCancelBooking(booking.bookingId)}
                          className="px-3 py-1 bg-red-600 text-white rounded text-sm hover:bg-red-700 transition-colors"
                          title="Cancel this booking"
                        >
                          Cancel
                        </button>
                      )}
                      
                      {/* View Details Action - For all bookings */}
                      <button
                        onClick={() => handleViewDetails(booking)}
                        className="px-3 py-1 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 transition-colors"
                        title="View booking details"
                      >
                        Details
                      </button>
                      
                      {/* Copy Access Code - For ACTIVE bookings */}
                      {booking.status === 'ACTIVE' && booking.accessCode && (
                        <button
                          onClick={() => handleCopyAccessCode(booking.accessCode)}
                          className="px-3 py-1 bg-green-600 text-white rounded text-sm hover:bg-green-700 transition-colors"
                          title="Copy access code"
                        >
                          Copy Code
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default MyBookings;
