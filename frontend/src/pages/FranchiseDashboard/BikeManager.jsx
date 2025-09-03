import React, { useState, useEffect } from 'react';
import bikeService from '../../services/bikeService';

const BikeManager = () => {
  const [bikes, setBikes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [editingBike, setEditingBike] = useState(null);
  const [editingData, setEditingData] = useState({});
  const [newBike, setNewBike] = useState({
    type: '',
    accessCode: '',
    hourlyRate: '',
    discountCode: '',
    features: '',
    location: '',
    description: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Static pricing based on bike type
  const getStaticPrice = (bikeType) => {
    switch (bikeType) {
      case 'Gyroscooter':
        return 15;
      case 'eBike':
        return 12;
      case 'Segway':
        return 18;
      default:
        return '';
    }
  };

  // Load bikes on component mount
  useEffect(() => {
    loadBikes();
  }, []);

  const loadBikes = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await bikeService.getBikes();
      if (response.success && response.data) {
        
        // The API response structure is: { success: true, data: { data: { bikes: [...], totalCount: 14, hasMore: false } } }
        let bikesData = response.data.data.bikes || [];
        
        // Filter out deleted bikes - they should not show in the frontend
        bikesData = bikesData.filter(bike => bike.status !== 'DELETED');
        
        setBikes(bikesData);
      } else {
        setError(response.error || 'Failed to load bikes');
      }
    } catch (err) {
      setError(err.message || 'Error loading bikes');
      console.error('Error loading bikes:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    
    if (name === 'type') {
      // When bike type changes, automatically set the static price
      const staticPrice = getStaticPrice(value);
      setNewBike({ 
        ...newBike, 
        [name]: value,
        hourlyRate: staticPrice
      });
    } else {
      setNewBike({ ...newBike, [name]: value });
    }
  };

  const handleEditInputChange = (e) => {
    setEditingData({ ...editingData, [e.target.name]: e.target.value });
  };

  const handleAddBike = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    
    try {
      const response = await bikeService.createBike(newBike);
      if (response.success) {
        // Reset form
        setNewBike({ 
          type: '', 
          accessCode: '', 
          hourlyRate: '', 
          discountCode: '', 
          features: '', 
          location: '', 
          description: '' 
        });
        await loadBikes(); // Reload bikes
        setSuccess('Bike created successfully!');
        setError(null);
        // Clear success message after 3 seconds
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(response.error || 'Failed to create bike');
        setSuccess(null);
      }
    } catch (err) {
      setError(err.message || 'Error creating bike');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditBike = async (bikeId, updateData) => {
    try {
      setError(null);
      const response = await bikeService.updateBike(bikeId, updateData);
      if (response.success) {
        setEditingBike(null);
        setEditingData({});
        await loadBikes(); // Reload bikes
        setSuccess('Bike updated successfully!');
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(response.error || 'Failed to update bike');
      }
    } catch (err) {
      setError(err.message);
      console.error('Error updating bike:', err);
    }
  };

  const handleDeleteBike = async (bikeId) => {
    if (!window.confirm('Are you sure you want to delete this bike?')) {
      return;
    }
    
    try {
      setError(null);
      const response = await bikeService.deleteBike(bikeId);
      if (response.success) {
        await loadBikes(); // Reload bikes
        setSuccess('Bike deleted successfully!');
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(response.error || 'Failed to delete bike');
      }
    } catch (err) {
      setError(err.message);
      console.error('Error deleting bike:', err);
    }
  };

  const handleStatusChange = async (bikeId, newStatus) => {
    try {
      setError(null);
      const response = await bikeService.updateBikeStatus(bikeId, newStatus);
      if (response.success) {
        await loadBikes(); // Reload bikes
      } else {
        setError(response.error || 'Failed to update bike status');
      }
    } catch (err) {
      setError(err.message);
      console.error('Error updating bike status:', err);
    }
  };

  const startEditing = (bike) => {
    setEditingBike(bike.bikeId);
    setEditingData({
      features: bike.features || '',
      location: bike.location || '',
      discountCode: bike.discountCode || ''
    });
  };

  const cancelEditing = () => {
    setEditingBike(null);
    setEditingData({});
  };

  const saveEdit = async (bikeId) => {
    await handleEditBike(bikeId, editingData);
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-lg">
      <h2 className="text-2xl font-bold mb-4 text-gray-900">Manage Bikes</h2>
      
      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
          {error}
        </div>
      )}
      
      {success && (
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
          {success}
        </div>
      )}
      
      <form onSubmit={handleAddBike} className="space-y-4 mb-6">
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
          <h3 className="text-sm font-medium text-blue-800 mb-2">Static Pricing System</h3>
          <div className="text-xs text-blue-700 space-y-1">
            <p>• <strong>Gyroscooter:</strong> $15/hour</p>
            <p>• <strong>eBike:</strong> $12/hour</p>
            <p>• <strong>Segway:</strong> $18/hour</p>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Bike Type</label>
            <select
              name="type"
              value={newBike.type}
              onChange={handleInputChange}
              required
              className="w-full border border-gray-300 px-3 py-2 rounded-lg"
            >
              <option value="">Select Type</option>
              <option value="eBike">eBike</option>
              <option value="Gyroscooter">Gyroscooter</option>
              <option value="Segway">Segway</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Access Code</label>
            <input
              type="text"
              name="accessCode"
              value={newBike.accessCode}
              onChange={handleInputChange}
              className="w-full border border-gray-300 px-3 py-2 rounded-lg"
              required
              placeholder="Code customers will use to unlock bike"
            />
            <p className="text-xs text-gray-500 mt-1">
              This access code will be provided to customers when they book this bike
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Hourly Rate ($)</label>
            <input
              type="number"
              name="hourlyRate"
              value={newBike.hourlyRate}
              onChange={handleInputChange}
              className="w-full border border-gray-300 px-3 py-2 rounded-lg bg-gray-50"
              required
              readOnly
              placeholder={newBike.type ? `$${getStaticPrice(newBike.type)}/hr` : 'Select bike type first'}
            />
            <p className="text-xs text-gray-500 mt-1">
              {newBike.type ? `Static price for ${newBike.type}: $${getStaticPrice(newBike.type)}/hr` : 'Price will be set automatically based on bike type'}
            </p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Discount Code</label>
            <input
              type="text"
              name="discountCode"
              value={newBike.discountCode}
              onChange={handleInputChange}
              className="w-full border border-gray-300 px-3 py-2 rounded-lg"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Features</label>
            <input
              type="text"
              name="features"
              value={newBike.features}
              onChange={handleInputChange}
              placeholder="Comma-separated features"
              className="w-full border border-gray-300 px-3 py-2 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Location</label>
            <input
              type="text"
              name="location"
              value={newBike.location}
              onChange={handleInputChange}
              placeholder="Bike location"
              className="w-full border border-gray-300 px-3 py-2 rounded-lg"
            />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700">Description</label>
          <textarea
            name="description"
            value={newBike.description}
            onChange={handleInputChange}
            placeholder="Bike description"
            className="w-full border border-gray-300 px-3 py-2 rounded-lg"
            rows="3"
          />
        </div>
        <button
          type="submit"
          disabled={isSubmitting}
          className="bg-emerald-600 text-white px-6 py-2 rounded-lg hover:bg-emerald-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSubmitting ? 'Adding Bike...' : 'Add Bike'}
        </button>
      </form>

      {/* List of Bikes */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold text-gray-800">Bike List</h3>
          {loading && <span className="text-sm text-gray-500">Loading...</span>}
        </div>
        
        {loading ? (
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-600 mx-auto"></div>
            <p className="text-sm text-gray-500 mt-2">Loading bikes...</p>
          </div>
        ) : bikes.length === 0 ? (
          <p className="text-sm text-gray-600">No bikes added yet.</p>
        ) : (
          <div className="space-y-4">
            {bikes.map((bike) => (
              <div key={bike.bikeId} className="p-4 bg-gray-50 border rounded-lg">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <h4 className="font-semibold text-gray-900">{bike.type}</h4>
                    <p className="text-sm text-gray-600">ID: {bike.bikeId}</p>
                  </div>
                  <div className="flex space-x-2">
                    <select
                      value={bike.status}
                      onChange={(e) => handleStatusChange(bike.bikeId, e.target.value)}
                      className="text-xs border border-gray-300 rounded px-2 py-1"
                    >
                      <option value="AVAILABLE">Available</option>
                      <option value="BOOKED">Booked</option>
                      <option value="MAINTENANCE">Maintenance</option>
                      <option value="DELETED">Deleted</option>
                    </select>
                    <button
                      onClick={() => editingBike === bike.bikeId ? cancelEditing() : startEditing(bike)}
                      className="text-xs bg-blue-500 text-white px-2 py-1 rounded hover:bg-blue-600"
                    >
                      {editingBike === bike.bikeId ? 'Cancel' : 'Edit'}
                    </button>
                    <button
                      onClick={() => handleDeleteBike(bike.bikeId)}
                      className="text-xs bg-red-500 text-white px-2 py-1 rounded hover:bg-red-600"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="font-medium">Rate:</span> ${bike.hourlyRate}/hr
                    <span className="text-xs text-gray-500 ml-1">
                      ({bike.type === 'Gyroscooter' ? 'Static' : bike.type === 'eBike' ? 'Static' : bike.type === 'Segway' ? 'Static' : 'Custom'})
                    </span>
                  </div>
                  <div>
                    <span className="font-medium">Customer Access Code:</span> <span className="font-mono">{bike.accessCode}</span>
                    <span className="text-xs text-gray-500 ml-1">(for bike unlocking)</span>
                  </div>
                  <div>
                    <span className="font-medium">Discount:</span> {bike.discountCode || 'None'}
                  </div>
                  <div>
                    <span className="font-medium">Location:</span> {bike.location || 'Not specified'}
                  </div>
                </div>
                
                {bike.features && (
                  <div className="mt-2">
                    <span className="font-medium text-sm">Features:</span> {bike.features}
                  </div>
                )}
                
                {bike.description && (
                  <div className="mt-2">
                    <span className="font-medium text-sm">Description:</span> {bike.description}
                  </div>
                )}
                
                {/* Edit Form */}
                {editingBike === bike.bikeId && (
                  <div className="mt-4 p-4 bg-white border rounded-lg">
                    <h5 className="font-medium text-gray-900 mb-3">Edit Bike Details</h5>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Features</label>
                        <input
                          type="text"
                          name="features"
                          value={editingData.features}
                          onChange={handleEditInputChange}
                          placeholder="Comma-separated features"
                          className="w-full border border-gray-300 px-2 py-1 rounded text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Location</label>
                        <input
                          type="text"
                          name="location"
                          value={editingData.location}
                          onChange={handleEditInputChange}
                          placeholder="Bike location"
                          className="w-full border border-gray-300 px-2 py-1 rounded text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">Discount Code</label>
                        <input
                          type="text"
                          name="discountCode"
                          value={editingData.discountCode}
                          onChange={handleEditInputChange}
                          placeholder="Discount code"
                          className="w-full border border-gray-300 px-2 py-1 rounded text-sm"
                        />
                      </div>
                    </div>
                    <div className="flex space-x-2 mt-3">
                      <button
                        onClick={() => saveEdit(bike.bikeId)}
                        className="text-xs bg-green-500 text-white px-3 py-1 rounded hover:bg-green-600"
                      >
                        Save
                      </button>
                      <button
                        onClick={cancelEditing}
                        className="text-xs bg-gray-500 text-white px-3 py-1 rounded hover:bg-gray-600"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
                
                <div className="mt-2 text-xs text-gray-500">
                  Created: {new Date(bike.createdAt).toLocaleDateString()}
                  {bike.updatedAt !== bike.createdAt && (
                    <span> • Updated: {new Date(bike.updatedAt).toLocaleDateString()}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default BikeManager;
