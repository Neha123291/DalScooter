// Home screen that combines header, hero, bikes, assistant, feedback, and footer

import React from 'react';
import { Bike } from 'lucide-react';
import Header from '../components/Header';
import HeroSection from '../components/HeroSection';
import BikeCard from '../components/BikeCard';
import VirtualAssistant from '../components/VirtualAssistant';
import FeedbackTable from '../components/FeedbackTable';
import Footer from '../components/Footer';

import bikes from '../data/bikes';
import feedback from '../data/feedback';

const HomePage = ({ setCurrentPage, isLoggedIn, loggedInUser, setIsLoggedIn, setLoggedInUser }) => {
  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-teal-100">
      {/* Header - Show different header for logged-in users */}
      {isLoggedIn ? (
        <header className="bg-white shadow-lg sticky top-0 z-50">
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
              <nav className="flex items-center space-x-4">
                <span className="text-gray-700">
                  Welcome, {loggedInUser?.name || loggedInUser?.email}
                  {loggedInUser?.userType && (
                    <span className="text-sm text-emerald-600 ml-2">
                      ({loggedInUser.userType})
                    </span>
                  )}
                </span>
                <button
                  onClick={() => setCurrentPage('dashboard')}
                  className="bg-gradient-to-r from-emerald-600 to-cyan-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:shadow-lg transition-all"
                >
                  Dashboard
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
              </nav>
            </div>
          </div>
        </header>
      ) : (
        <Header
          onSignInClick={() => setCurrentPage('signin')}
          onSignUpClick={() => setCurrentPage('signup')}
        />
      )}

      {/* Hero Section */}
      <HeroSection />

      {/* Available Bikes Section */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h3 className="text-3xl font-bold text-gray-900 mb-4">Available Bikes & Scooters</h3>
            <p className="text-gray-600">Choose from our diverse fleet of premium vehicles</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {bikes.map((bike) => (
              <BikeCard key={bike.id} bike={bike} />
            ))}
          </div>
        </div>
      </section>

      {/* Virtual Assistant */}
      <VirtualAssistant />

      {/* Feedback Table */}
      <FeedbackTable feedbackList={feedback} />

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default HomePage;
