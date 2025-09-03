import React, { useState } from 'react';
import HomePage from './pages/HomePage';
import SignInPage from './pages/SignInPage';
import SignUpPage from './pages/SignUpPage';
import CustomerDashboard from './pages/CustomerDashboard/CustomerDashboard';
import FranchiseDashboard from './pages/FranchiseDashboard/FranchiseDashboard';
import BookingConfirmation from './pages/CustomerDashboard/BookingConfirmation';
import ChatBubble from './components/ChatBubble';
import { NotificationProvider } from './components/SuccessNotification';

const App = () => {
  // Application state management
  const [currentPage, setCurrentPage] = useState('home');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState(null);
  const [submittedBooking, setSubmittedBooking] = useState(null);

  // Main application routing based on current page state
  const renderCurrentPage = () => {
    switch (currentPage) {
      case 'signin':
        return (
          <SignInPage
            setCurrentPage={setCurrentPage}
            setIsLoggedIn={setIsLoggedIn}
            setLoggedInUser={setLoggedInUser}
          />
        );

      case 'signup':
        return (
          <SignUpPage setCurrentPage={setCurrentPage} />
        );

      case 'dashboard':
        // Route to appropriate dashboard based on user type
        if (loggedInUser?.userType === 'franchise') {
          return (
            <FranchiseDashboard
              loggedInUser={loggedInUser}
              setCurrentPage={setCurrentPage}
              setIsLoggedIn={setIsLoggedIn}
              setLoggedInUser={setLoggedInUser}
            />
          );
        } else {
          return (
            <CustomerDashboard
              loggedInUser={loggedInUser}
              setCurrentPage={setCurrentPage}
              setIsLoggedIn={setIsLoggedIn}
              setLoggedInUser={setLoggedInUser}
              setSubmittedBooking={setSubmittedBooking}
            />
          );
        }

      case 'booking-confirmation':
        return (
          <BookingConfirmation
            setCurrentPage={setCurrentPage}
            submittedBooking={submittedBooking}
          />
        );

      default:
        return (
          <HomePage
            setCurrentPage={setCurrentPage}
            isLoggedIn={isLoggedIn}
            loggedInUser={loggedInUser}
            setIsLoggedIn={setIsLoggedIn}
            setLoggedInUser={setLoggedInUser}
          />
        );
    }
  };

  return (
    <NotificationProvider>
      {renderCurrentPage()}
      <ChatBubble />
    </NotificationProvider>
  );
};

export default App;
