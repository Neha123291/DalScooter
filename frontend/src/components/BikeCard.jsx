// Card UI for displaying bike/scooter details (used in HomePage)
import React from 'react';
import { Bike, Zap, Navigation, Star } from 'lucide-react';

const BikeCard = ({ bike }) => {
  const getIcon = (type) => {
    if (type === 'eBike') return <Bike className="h-6 w-6 text-emerald-600" />;
    if (type === 'Gyroscooter') return <Zap className="h-6 w-6 text-orange-600" />;
    if (type === 'Segway') return <Navigation className="h-6 w-6 text-cyan-600" />;
    return null;
  };

  return (
    <div className="bg-white rounded-xl shadow-lg hover:shadow-xl transition-shadow border border-gray-100">
      <div className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            {getIcon(bike.type)}
            <span className="text-sm font-medium text-gray-500">{bike.type}</span>
          </div>
          <div className="flex items-center space-x-1">
            <Star className="h-4 w-4 text-yellow-400 fill-current" />
            <span className="text-sm text-gray-600">{bike.rating}</span>
          </div>
        </div>
        <h4 className="text-xl font-semibold text-gray-900 mb-2">{bike.name}</h4>
        <p className="text-2xl font-bold text-emerald-600 mb-4">${bike.hourlyRate}/hour</p>
        <div className="flex items-center text-green-600 mb-4">
          <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
          <span className="text-sm font-medium">{bike.available} available</span>
        </div>
        <div className="space-y-2 mb-4">
          {bike.features.map((feature, index) => (
            <div key={index} className="flex items-center text-sm text-gray-600">
              <div className="w-1 h-1 bg-gray-400 rounded-full mr-2"></div>
              {feature}
            </div>
          ))}
        </div>
        <button className="w-full bg-gradient-to-r from-emerald-600 to-cyan-600 text-white py-2 rounded-lg font-medium hover:shadow-lg transition-all">
          View Details
        </button>
      </div>
    </div>
  );
};

export default BikeCard;
