import React, { useState } from 'react';
import { Bike } from 'lucide-react';
import BookingForm from './BookingForm';
import MyBookings from './MyBookings';
import FeedbackForm from './FeedbackForm';
import VirtualAssistant from './VirtualAssistant';
import CustomerSupport from '../../components/CustomerSupport';
import CustomerMessages from '../../components/CustomerMessages';


const CustomerDashboard = ({ loggedInUser, setCurrentPage, setIsLoggedIn, setLoggedInUser, setSubmittedBooking }) => {
  const [activeTab, setActiveTab] = useState('booking');

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-teal-100">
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
              <span className="text-gray-700">Welcome, {loggedInUser?.userType === 'franchise' ? 'Franchise Operator' : 'Customer'} {loggedInUser?.name || loggedInUser?.email}</span>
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

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="border-b border-gray-200 mb-8">
          <nav className="-mb-px flex space-x-8">
            {['booking', 'bookings', 'feedback', 'support', 'messages', 'assistant'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`py-2 px-1 border-b-2 font-medium text-sm capitalize ${
                  activeTab === tab
                    ? 'border-emerald-500 text-emerald-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                {tab === 'booking' ? 'New Booking' :
                 tab === 'bookings' ? 'My Bookings' :
                 tab === 'feedback' ? 'Give Feedback' :
                 tab === 'support' ? 'Submit Issue' :
                 tab === 'messages' ? 'My Messages' :
                 tab === 'assistant' ? 'Virtual Assistant' : tab}
              </button>
            ))}
          </nav>
        </div>

        {activeTab === 'booking' && <BookingForm setCurrentPage={setCurrentPage} setSubmittedBooking={setSubmittedBooking} />}
        {activeTab === 'bookings' && <MyBookings />}
        {activeTab === 'feedback' && <FeedbackForm loggedInUser={loggedInUser} />}
        {activeTab === 'support' && <CustomerSupport loggedInUser={loggedInUser} />}
        {activeTab === 'messages' && <CustomerMessages loggedInUser={loggedInUser} />}
        {activeTab === 'assistant' && <VirtualAssistant loggedInUser={loggedInUser} />}

      </div>
    </div>
  );
};

export default CustomerDashboard;
