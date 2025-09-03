// Bottom section with contact info, links, and company summary

import React from 'react';
import { Bike, MapPin, Phone, Mail } from 'lucide-react';

const Footer = () => {
  return (
    <footer className="bg-gray-900 text-white py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center space-x-3 mb-4">
              <div className="bg-gradient-to-r from-emerald-600 to-cyan-600 p-2 rounded-lg">
                <Bike className="h-6 w-6 text-white" />
              </div>
              <h4 className="text-xl font-bold">DALScooter</h4>
            </div>
            <p className="text-gray-400">The future of urban mobility, available today.</p>
          </div>
          <div>
            <h5 className="text-lg font-semibold mb-4">Services</h5>
            <ul className="space-y-2 text-gray-400">
              <li>Gyroscooter Rental</li>
              <li>eBike Rental</li>
              <li>Segway Rental</li>
              <li>Virtual Assistant</li>
            </ul>
          </div>
          <div>
            <h5 className="text-lg font-semibold mb-4">Support</h5>
            <ul className="space-y-2 text-gray-400">
              <li>Help Center</li>
              <li>Contact Us</li>
              <li>Safety Guidelines</li>
              <li>Terms of Service</li>
            </ul>
          </div>
          <div>
            <h5 className="text-lg font-semibold mb-4">Contact</h5>
            <div className="space-y-2 text-gray-400">
              <div className="flex items-center space-x-2">
                <MapPin className="h-4 w-4" />
                <span>Halifax, Nova Scotia</span>
              </div>
              <div className="flex items-center space-x-2">
                <Phone className="h-4 w-4" />
                <span>+1 (902) 555-0123</span>
              </div>
              <div className="flex items-center space-x-2">
                <Mail className="h-4 w-4" />
                <span>info@dalscooter.com</span>
              </div>
            </div>
          </div>
        </div>
        <div className="border-t border-gray-800 mt-8 pt-8 text-center text-gray-400">
          <p>&copy; 2025 DALScooter. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
