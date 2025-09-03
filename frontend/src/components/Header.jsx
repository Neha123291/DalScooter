//  Top navigation bar with DALScooter logo and sign-in/up buttons

import React from 'react';
import { Bike } from 'lucide-react';

const Header = ({ onSignInClick, onSignUpClick }) => {
  return (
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
            <button
              onClick={onSignInClick}
              className="text-gray-700 hover:text-emerald-600 px-3 py-2 rounded-md text-sm font-medium transition-colors"
            >
              Sign In
            </button>
            <button
              onClick={onSignUpClick}
              className="bg-gradient-to-r from-emerald-600 to-cyan-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:shadow-lg transition-all"
            >
              Sign Up
            </button>
          </nav>
        </div>
      </div>
    </header>
  );
};

export default Header;
