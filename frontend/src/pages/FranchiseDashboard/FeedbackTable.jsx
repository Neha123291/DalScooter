import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, AlertCircle, Loader2 } from 'lucide-react';
import { getFeedbackData } from '../../config/api'; 

export const FeedbackTable = ({ loggedInUser }) => {
  const [feedbackData, setFeedbackData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);

  useEffect(() => {
    const fetchFeedback = async () => {
      if (!loggedInUser?.franchiseId) {
        console.log(loggedInUser)
        setError('No franchise ID available');
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const result = await getFeedbackData(loggedInUser.franchiseId);
        
        if (result.success) {
          console.log(result)
          setFeedbackData(result.data.data || []);
          setError(null);
        } else {
          setError(result.error || 'Failed to fetch feedback data');
          setFeedbackData([]);
        }
      } catch (err) {
        setError('An unexpected error occurred');
        setFeedbackData([]);
      } finally {
        setLoading(false);
      }
    };

    fetchFeedback();
  }, [loggedInUser]);

  // Calculate pagination
  const totalItems = feedbackData.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentItems = feedbackData.slice(startIndex, endIndex);

  // Pagination handlers
  const goToPage = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const goToPrevious = () => goToPage(currentPage - 1);
  const goToNext = () => goToPage(currentPage + 1);

  // Generate page numbers for pagination
  const getPageNumbers = () => {
    const delta = 2;
    const range = [];
    const rangeWithDots = [];

    for (let i = Math.max(2, currentPage - delta); 
         i <= Math.min(totalPages - 1, currentPage + delta); 
         i++) {
      range.push(i);
    }

    if (currentPage - delta > 2) {
      rangeWithDots.push(1, '...');
    } else {
      rangeWithDots.push(1);
    }

    rangeWithDots.push(...range);

    if (currentPage + delta < totalPages - 1) {
      rangeWithDots.push('...', totalPages);
    } else {
      rangeWithDots.push(totalPages);
    }

    return rangeWithDots;
  };

  if (loading) {
    return (
      <div className="bg-white shadow rounded-lg p-6 mt-8">
        <h2 className="text-xl font-semibold text-gray-700 mb-4">Customer Feedback</h2>
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
          <span className="ml-2 text-gray-600">Loading feedback data...</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white shadow rounded-lg p-6 mt-8">
        <h2 className="text-xl font-semibold text-gray-700 mb-4">Customer Feedback</h2>
        <div className="flex items-center justify-center py-8 text-red-600">
          <AlertCircle className="h-8 w-8" />
          <span className="ml-2">{error}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white shadow rounded-lg p-6 mt-8">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-semibold text-gray-700">Customer Feedback</h2>
        <div className="text-sm text-gray-500">
          Showing {startIndex + 1}-{Math.min(endIndex, totalItems)} of {totalItems} entries
        </div>
      </div>

      {feedbackData.length === 0 ? (
        <div className="text-center py-8 text-gray-500">
          No feedback data available
        </div>
      ) : (
        <>
          {/* Table */}
          <div className="overflow-x-auto">
            <table className="min-w-full table-auto">
              <thead>
                <tr className="bg-gray-50">
                  <th className="text-left text-sm font-semibold text-gray-600 px-4 py-3">FeedbackId</th>
                  <th className="text-left text-sm font-semibold text-gray-600 px-4 py-3">CustomerId</th>
                  <th className="text-left text-sm font-semibold text-gray-600 px-4 py-3">Rating</th>
                  <th className="text-left text-sm font-semibold text-gray-600 px-4 py-3">Timestamp</th>
                  <th className="text-left text-sm font-semibold text-gray-600 px-4 py-3">Comment</th>
                  <th className="text-left text-sm font-semibold text-gray-600 px-4 py-3">Bike Type</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {currentItems.map((feedback, index) => (
                  <tr key={feedback.id || index} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-700">
                      {feedback.feedbackId || `FB${startIndex + index + 1}`}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      {feedback.customerId || 'Anonymous'}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <div className="flex items-center">
                        <span className="text-yellow-400">
                          {'★'.repeat(Math.max(0, Math.min(5, feedback.rating || 0)))}
                        </span>
                        <span className="text-gray-300">
                          {'★'.repeat(5 - Math.max(0, Math.min(5, feedback.rating || 0)))}
                        </span>
                        <span className="ml-2 text-gray-600">
                          ({feedback.rating || 0}/5)
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      {feedback.timestamp ? new Date(feedback.timestamp).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700 max-w-xs">
                      <div className="truncate" title={feedback.comment}>
                        {feedback.comment || 'No comment'}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-700">
                      {feedback.bikeType || 'Unknown'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6">
              <div className="text-sm text-gray-700">
                Page {currentPage} of {totalPages}
              </div>
              
              <div className="flex items-center space-x-2">
                {/* Previous Button */}
                <button
                  onClick={goToPrevious}
                  disabled={currentPage === 1}
                  className={`p-2 rounded-md ${
                    currentPage === 1
                      ? 'text-gray-400 cursor-not-allowed'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>

                {/* Page Numbers */}
                <div className="flex items-center space-x-1">
                  {getPageNumbers().map((page, index) => (
                    <button
                      key={index}
                      onClick={() => typeof page === 'number' && goToPage(page)}
                      disabled={page === '...'}
                      className={`px-3 py-1 text-sm rounded-md ${
                        page === currentPage
                          ? 'bg-emerald-600 text-white'
                          : page === '...'
                          ? 'text-gray-400 cursor-default'
                          : 'text-gray-700 hover:bg-gray-100'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>

                {/* Next Button */}
                <button
                  onClick={goToNext}
                  disabled={currentPage === totalPages}
                  className={`p-2 rounded-md ${
                    currentPage === totalPages
                      ? 'text-gray-400 cursor-not-allowed'
                      : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default FeedbackTable;