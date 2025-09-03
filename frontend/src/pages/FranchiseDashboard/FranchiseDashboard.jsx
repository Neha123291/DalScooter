import React, { useState, useEffect } from 'react';
import BikeManager from './BikeManager';
import { Bike } from 'lucide-react';
import MessageInbox from './MessageInbox';
import FranchiseAssistant from './FranchiseAssistant';
import { FeedbackTable } from './FeedbackTable';
import EnhancedFranchiseMessages from '../../components/FranchiseMessages';
import { bookingService } from '../../services/bookingService';
import { authUtils } from '../../config/api';



const FranchiseDashboard = ({ setCurrentPage, setIsLoggedIn, setLoggedInUser, loggedInUser }) => {
  const [activeTab, setActiveTab] = useState('overview');
  const tabs = ['overview', 'bikeManager', 'assistant', 'messages'];
  
  // State for dynamic overview data
  const [recentBookings, setRecentBookings] = useState([]);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState(null);
  const [franchiseId, setFranchiseId] = useState(null);

  // Get franchise ID from current user
  useEffect(() => {
    const getFranchiseId = async () => {
      const currentUser = authUtils.getCurrentUser();
      
      if (currentUser && currentUser.email) {
        try {
          // For franchise users, we can use their email directly
          // The backend will resolve the franchiseId from the user's email
          return currentUser.email;
        } catch (error) {
          return null;
        }
      }
      return null;
    };

    getFranchiseId().then(setFranchiseId);
  }, [loggedInUser]);

  // Fetch recent bookings when franchise ID is available
  useEffect(() => {
    if (franchiseId && activeTab === 'overview') {
      loadRecentBookings();
    }
  }, [franchiseId, activeTab]);

  const loadRecentBookings = async () => {
    try {
      setOverviewLoading(true);
      setOverviewError(null);
      
      const result = await bookingService.getFranchiseBookings(franchiseId);
      
      if (result.success && result.bookings) {
        // Sort by creation date and show all recent bookings (no limit)
        const sortedBookings = result.bookings
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        setRecentBookings(sortedBookings);
      } else if (result.bookings) {
        // If no success property but bookings exist
        const sortedBookings = result.bookings
          .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        setRecentBookings(sortedBookings);
      } else {
        setRecentBookings([]);
      }
    } catch (error) {
      console.error('Error loading recent bookings:', error);
      setOverviewError('Failed to load recent bookings');
      setRecentBookings([]);
    } finally {
      setOverviewLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-gray-100">
      {/* Top Navigation Bar */}
      <header className="bg-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3">
              <div className="bg-gradient-to-r from-emerald-600 to-cyan-600 p-2 rounded-lg">
                <Bike className="h-8 w-8 text-white" />
              </div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-emerald-600 to-cyan-600 bg-clip-text text-transparent">
                DALScooter
              </h1>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-gray-700">Welcome, Franchise Operator {loggedInUser?.name || loggedInUser?.email}</span>
              <button
                onClick={() => setCurrentPage('home')}
                className="text-gray-700 hover:text-emerald-600 px-3 py-2 rounded-md text-sm font-medium transition-colors"
              >
                Home
              </button>
              <button
                onClick={() => {
                  setIsLoggedIn(false);
                  setLoggedInUser(null);
                  setCurrentPage('home');
                }}
                className="text-gray-700 hover:text-red-600 px-3 py-2 rounded-md text-sm font-medium transition-colors"
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Dashboard Tabs and Content */}
      <div className="max-w-6xl mx-auto py-10 px-4 sm:px-6 lg:px-8">
        {/* Tab Navigation */}
        <div className="border-b border-gray-200 mb-6">
          <nav className="-mb-px flex space-x-8">
            {tabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`py-2 px-4 border-b-2 font-medium text-sm capitalize ${
                  activeTab === tab
                    ? 'border-emerald-500 text-emerald-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {tab === 'overview'
                  ? 'Overview'
                  : tab === 'bikeManager'
                  ? 'Manage Bikes'
                  : tab === 'assistant'
                  ? 'Virtual Assistant'
                  : 'Messages'}
              </button>
            ))}
          </nav>
        </div>

        {/* Tab Content */}
        {activeTab === 'overview' && (
          <>
            {/* Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
              <div className="bg-white shadow rounded-lg p-6">
                <h2 className="text-xl font-semibold text-gray-700 mb-2">Total Bookings</h2>
                <p className="text-3xl font-bold text-emerald-600">
                  {overviewLoading ? '...' : recentBookings.length}
                </p>
                <p className="text-sm text-gray-500 mt-1">Recent bookings</p>
              </div>
              <div className="bg-white shadow rounded-lg p-6">
                <h2 className="text-xl font-semibold text-gray-700 mb-2">Active Rentals</h2>
                <p className="text-3xl font-bold text-yellow-500">
                  {overviewLoading ? '...' : recentBookings.filter(b => b.status === 'ACTIVE').length}
                </p>
                <p className="text-sm text-gray-500 mt-1">Currently active</p>
              </div>
              <div className="bg-white shadow rounded-lg p-6">
                <h2 className="text-xl font-semibold text-gray-700 mb-2">Total Revenue</h2>
                <p className="text-3xl font-bold text-cyan-600">
                  {overviewLoading ? '...' : `$${recentBookings.reduce((sum, b) => {
                    const duration = b.durationHours || 1;
                    const hourlyRate = b.bikeDetails?.hourlyRate || 0;
                    return sum + (duration * hourlyRate);
                  }, 0).toFixed(2)}`}
                </p>
                <p className="text-sm text-gray-500 mt-1">From recent bookings</p>
              </div>
            </div>

            {/* Recent Bookings Table */}
            <div className="bg-white shadow rounded-lg p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-semibold text-gray-700">Recent Bookings</h2>
                <button 
                  onClick={loadRecentBookings}
                  disabled={overviewLoading}
                  className="px-3 py-1 text-sm bg-emerald-600 text-white rounded hover:bg-emerald-700 disabled:opacity-50"
                >
                  {overviewLoading ? 'Loading...' : 'Refresh'}
                </button>
              </div>
              
              {overviewError && (
                <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg">
                  {overviewError}
                </div>
              )}
              
              {overviewLoading ? (
                <div className="text-center py-8">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600"></div>
                  <p className="mt-2 text-gray-600">Loading recent bookings...</p>
                </div>
              ) : recentBookings.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  <p className="text-lg mb-2">No recent bookings found</p>
                  <p className="text-sm">Bookings will appear here once customers make reservations</p>
                </div>
              ) : (
                <table className="min-w-full table-auto">
                  <thead>
                    <tr className="bg-gray-50">
                      <th className="text-left text-sm font-semibold text-gray-600 px-4 py-2">Booking ID</th>
                      <th className="text-left text-sm font-semibold text-gray-600 px-4 py-2">Customer</th>
                      <th className="text-left text-sm font-semibold text-gray-600 px-4 py-2">Bike Details</th>
                      <th className="text-left text-sm font-semibold text-gray-600 px-4 py-2">Date & Time</th>
                      <th className="text-left text-sm font-semibold text-gray-600 px-4 py-2">Duration</th>
                      <th className="text-left text-sm font-semibold text-gray-600 px-4 py-2">Status</th>
                      <th className="text-left text-sm font-semibold text-gray-600 px-4 py-2">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentBookings.map((booking) => {
                      const startDate = new Date(booking.startTime || booking.createdAt);
                      const endDate = new Date(booking.endTime || booking.createdAt);
                      const duration = booking.durationHours || 1;
                      const hourlyRate = booking.bikeDetails?.hourlyRate || 0;
                      const totalAmount = duration * hourlyRate;
                      
                      return (
                        <tr key={booking.bookingId} className="hover:bg-gray-50 border-b">
                          <td className="px-4 py-3 text-sm text-gray-700 font-mono">
                            {booking.bookingId.substring(0, 8)}...
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700">
                            <div>
                              <div className="font-medium">{booking.userName || 'N/A'}</div>
                              <div className="text-xs text-gray-500">{booking.userEmail}</div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700">
                            <div>
                              <div className="font-medium">{booking.bikeType || booking.bikeDetails?.type || 'N/A'}</div>
                              <div className="text-xs text-gray-500">ID: {booking.bikeId}</div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700">
                            <div>
                              <div>{startDate.toLocaleDateString()}</div>
                              <div className="text-xs text-gray-500">
                                {startDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} - 
                                {endDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700">
                            {duration} hour{duration !== 1 ? 's' : ''}
                          </td>
                          <td className="px-4 py-3 text-sm">
                            <span className={`text-xs font-medium px-2 py-1 rounded-full ${
                              booking.status === 'ACTIVE' ? 'bg-green-100 text-green-700' :
                              booking.status === 'COMPLETED' ? 'bg-blue-100 text-blue-700' :
                              booking.status === 'CANCELLED' ? 'bg-red-100 text-red-700' :
                              booking.approvalStatus === 'APPROVED' ? 'bg-emerald-100 text-emerald-700' :
                              'bg-gray-100 text-gray-700'
                            }`}>
                              {booking.status === 'ACTIVE' ? 'ACTIVE' :
                               booking.status === 'COMPLETED' ? 'COMPLETED' :
                               booking.status === 'CANCELLED' ? 'CANCELLED' :
                               booking.approvalStatus || 'PENDING'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-sm text-gray-700 font-medium">
                            ${totalAmount.toFixed(2)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div> 

            { /* Data Visualization */}
            <FeedbackTable loggedInUser={loggedInUser} />

            { /* Feedback Polarity */}
            <iframe 
              className='w-full h-96 rounded-lg' 
              src="https://lookerstudio.google.com/embed/reporting/cf4ab87d-fa12-43ae-a83e-6478123392eb/page/p_6yjgjwauud"
              style={{border: 0}} 
              allowFullScreen 
              sandbox="allow-storage-access-by-user-activation allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            />
          </>
        )}

        {activeTab === 'bikeManager' && <BikeManager />}

        {activeTab === 'assistant' && <FranchiseAssistant />}

        {activeTab === 'messages' && <EnhancedFranchiseMessages franchiseUser={loggedInUser} />}
      </div>
    </div>
  );
};

export default FranchiseDashboard;
