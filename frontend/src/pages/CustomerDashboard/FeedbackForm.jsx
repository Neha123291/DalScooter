import React, { useEffect, useState } from 'react';
import { getFranchiseList, submitFeedback } from '../../config/api';

const FeedbackForm = ({ loggedInUser }) => {
  const [feedbackForm, setFeedbackForm] = useState({
    bikeType: '',
    franchiseId: '',
    rating: 0,
    feedback: ''
  });
  const [franchises, setFranchises] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [loadingFranchises, setLoadingFranchises] = useState(true);
  const [franchiseError, setFranchiseError] = useState(null);

  // Debug: Log when franchises state changes
  useEffect(() => {
    console.log('Franchises state updated:', franchises);
  }, [franchises]);


const handleSubmit = async (e) => {
  e.preventDefault();
  
  try {
    setSubmitting(true);
    
    // Map form data to match Lambda function expectations
    const feedbackData = {
      userId: loggedInUser.userId, // You might want to get this from user context/auth
      franchiseId: feedbackForm.franchiseId,
      comment: feedbackForm.feedback,
      rating: feedbackForm.rating,
      bikeType: feedbackForm.bikeType
      // Note: bikeType is not used in Lambda, you might want to include it in comment or add it to Lambda
    };
    
    console.log('Submitting feedback:', feedbackData);
    
    const result = await submitFeedback(feedbackData);
    
    if (result.success) {
      alert('Thank you for your feedback!');
      // Reset form on successful submission
      setFeedbackForm({
        bikeType: '',
        franchiseId: '',
        rating: 0,
        feedback: ''
      });
    } else {
      alert(`Failed to submit feedback: ${result.error}`);
    }
    
  } catch (error) {
    console.error('Error submitting feedback:', error);
    alert('An error occurred while submitting feedback. Please try again.');
  } finally {
    setSubmitting(false);
  }
};

  useEffect( () => {
    const fetchFranchises = async () => {
      try {
        setLoadingFranchises(true);
        setFranchiseError(null);
        
        const result = await getFranchiseList();
        console.log('Franchise result:', result);
        
        if (result.success) {
          console.log('Setting franchises:', result.data.data.franchises);
          console.log('Result data structure:', result.data);
          // Ensure we always set an array
          const franchisesData = Array.isArray(result.data.data.franchises) ? result.data.data.franchises : [];
          console.log('Processed franchises data:', franchisesData);
          setFranchises(franchisesData);
        } else {
          console.log('Franchise error:', result.error);
          setFranchiseError(result.error || 'Failed to load franchises');
        }
      } catch (error) {
        console.error('Error loading franchises:', error);
        setFranchiseError('Failed to load franchises');
      } finally {
        setLoadingFranchises(false);
      }
    }
    fetchFranchises()
  }, [])

  return (
    <div className="bg-white rounded-xl shadow-lg p-8">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">Give Feedback</h2>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Bike Type</label>
            <select
              value={feedbackForm.bikeType}
              onChange={(e) => setFeedbackForm({ ...feedbackForm, bikeType: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              required
            >
              <option value="">Select a bike type</option>
              <option value="eBike">eBike - $12/hour</option>
              <option value="Gyroscooter">Gyroscooter - $15/hour</option>
              <option value="Segway">Segway - $18/hour</option>
            </select>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Franchise Location</label>
            <select
              value={feedbackForm.franchiseId}
              onChange={(e) => setFeedbackForm({ ...feedbackForm, franchiseId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
              required
              disabled={loadingFranchises}
            >
              <option value="">
                {loadingFranchises ? 'Loading franchises...' : 'Select a franchise location'}
              </option>
                             {console.log('Rendering franchises:', franchises)}
               {Array.isArray(franchises) && franchises.map((franchise) => (
                 <option key={franchise.franchiseId} value={franchise.franchiseId}>
                   {franchise.franchiseName || `Franchise ${franchise.franchiseId}`}
                 </option>
               ))}
            </select>
            {franchiseError && (
              <p className="text-sm text-red-600 mt-1">{franchiseError}</p>
            )}
          </div>
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Rating</label>
          <div className="flex space-x-2">
            {[1, 2, 3, 4, 5].map(star => (
              <button
                key={star}
                type="button"
                onClick={() => setFeedbackForm({ ...feedbackForm, rating: star })}
                className={`text-2xl transition-colors ${
                  star <= feedbackForm.rating ? 'text-yellow-400' : 'text-gray-300'
                } hover:text-yellow-400`}
              >
                ★
              </button>
            ))}
          </div>
          {feedbackForm.rating > 0 && (
            <p className="text-sm text-gray-600 mt-1">
              You rated: {feedbackForm.rating} star{feedbackForm.rating > 1 ? 's' : ''}
            </p>
          )}
        </div>
        
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">Your Feedback</label>
          <textarea
            value={feedbackForm.feedback}
            onChange={(e) => setFeedbackForm({ ...feedbackForm, feedback: e.target.value })}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
            rows="4"
            placeholder="Please share your experience with us..."
            required
          />
        </div>
        
        <button
          type="submit"
          className="w-full bg-gradient-to-r from-emerald-600 to-cyan-600 text-white py-3 rounded-lg font-semibold hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          disabled={loadingFranchises || submitting}
        >
          {submitting ? 'Submitting...' : 'Submit Feedback'}
        </button>
      </form>
    </div>
  );
};

export default FeedbackForm;
