const API_BASE_URL = import.meta.env.MODE === 'development' 
  ? '' 
  : (import.meta.env.VITE_API_URL || '');

// Helper function to get auth token
const getAuthToken = () => {
  try {
    const authState = localStorage.getItem('dalscooter_auth');
    if (authState) {
      const auth = JSON.parse(authState);
      return auth.token || null;
    }
    return null;
  } catch (error) {
    return null;
  }
};

// Helper function to create headers
const createHeaders = () => {
  const headers = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-Requested-With': 'XMLHttpRequest'
  };
  
  const token = getAuthToken();
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  
  return headers;
};

// Helper function to handle API responses
const handleApiResponse = async (response) => {
  let data;
  const responseText = await response.text();
  
  console.log('Raw response:', responseText);
  console.log('Response status:', response.status);
  
  try {
    // Handle empty responses
    if (!responseText || responseText.trim() === '') {
      data = { message: 'Empty response', success: true };
    } else if (responseText.includes('<!DOCTYPE html>') || responseText.includes('<html>')) {
      // API Gateway is returning HTML - likely a 404 or error page
      throw new Error(`API endpoint not found (${response.status}): ${response.statusText}`);
    } else {
      // Clean the response text - remove any invalid JSON characters
      let cleanedText = responseText.trim();
      
      // Check if response starts with valid JSON
      if (cleanedText.startsWith('{') || cleanedText.startsWith('[')) {
        // Find the end of the JSON object/array
        let jsonEnd = -1;
        let braceCount = 0;
        let bracketCount = 0;
        let inString = false;
        let escapeNext = false;
        
        for (let i = 0; i < cleanedText.length; i++) {
          const char = cleanedText[i];
          
          if (escapeNext) {
            escapeNext = false;
            continue;
          }
          
          if (char === '\\') {
            escapeNext = true;
            continue;
          }
          
          if (char === '"' && !escapeNext) {
            inString = !inString;
            continue;
          }
          
          if (inString) continue;
          
          if (char === '{') braceCount++;
          if (char === '}') braceCount--;
          if (char === '[') bracketCount++;
          if (char === ']') bracketCount--;
          
          if (braceCount === 0 && bracketCount === 0 && (char === '}' || char === ']')) {
            jsonEnd = i + 1;
            break;
          }
        }
        
        if (jsonEnd > 0) {
          cleanedText = cleanedText.substring(0, jsonEnd);
        }
      }
      
      data = JSON.parse(cleanedText);
    }
  } catch (jsonError) {
    console.error('JSON parsing error:', jsonError);
    console.error('Response text:', responseText);
    
    if (response.status >= 400) {
      throw new Error(`Server error (${response.status}): ${response.statusText}`);
    }
    throw new Error(`Invalid response from server: ${jsonError.message}`);
  }
  
  if (!response.ok) {
    const errorMessage = data.error || data.message || `HTTP error! status: ${response.status}`;
    throw new Error(errorMessage);
  }
  
  return data;
};

export const bookingService = {
  // USER BOOKINGS (CUSTOMER VIEW)
  async getUserBookings(userId) {
    try {
      console.log('Fetching user bookings for:', userId);
      console.log('Using URL:', `${API_BASE_URL}/bookings?userId=${encodeURIComponent(userId)}`);
      
      const response = await fetch(`${API_BASE_URL}/bookings?userId=${encodeURIComponent(userId)}`, {
        method: 'GET',
        headers: createHeaders()
      });
      
      const data = await handleApiResponse(response);
      console.log('User bookings response:', data);
      
      return {
        success: true,
        bookings: data.bookings || data.Items || [],
        message: 'Bookings retrieved successfully'
      };
    } catch (error) {
      console.error('Error fetching user bookings:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch bookings',
        bookings: []
      };
    }
  },

  // FRANCHISE BOOKINGS (FRANCHISE VIEW)
  async getFranchiseBookings(franchiseId) {
    try {
      const response = await fetch(`${API_BASE_URL}/bookings?franchiseId=${encodeURIComponent(franchiseId)}`, {
        method: 'GET',
        headers: createHeaders()
      });
      
      const responseData = await handleApiResponse(response);
      console.log('Franchise bookings response:', responseData);
      
      // Handle the nested response structure: { success: true, data: { bookings: [...] } }
      const bookings = responseData.data?.bookings || responseData.bookings || responseData.Items || [];
      
      const data = {
        success: true,
        bookings: bookings,
        message: 'Franchise bookings retrieved successfully'
      };
      return data;
    } catch (error) {
      console.error('Error fetching franchise bookings:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch franchise bookings',
        bookings: []
      };
    }
  },

  async createBooking(bookingData) {
    try {
      const response = await fetch(`${API_BASE_URL}/bookings`, {
        method: 'POST',
        headers: createHeaders(),
        body: JSON.stringify(bookingData)
      });
      
      const data = await handleApiResponse(response);
      
      return {
        success: true,
        booking: data.booking || data,
        message: 'Booking created successfully'
      };
    } catch (error) {
      console.error('Error creating booking:', error);
      return {
        success: false,
        error: error.message || 'Failed to create booking'
      };
    }
  },

  async getBookingById(bookingId) {
    try {
      console.log('Fetching booking by ID:', bookingId);
      
      const response = await fetch(`${API_BASE_URL}/bookings/${encodeURIComponent(bookingId)}`, {
        method: 'GET',
        headers: createHeaders()
      });
      
      const data = await handleApiResponse(response);
      console.log('Get booking by ID response:', data);
      
      return {
        success: true,
        booking: data.booking || data,
        message: 'Booking retrieved successfully'
      };
    } catch (error) {
      console.error('Error fetching booking:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch booking'
      };
    }
  },

  async updateBooking(bookingId, updateData) {
    try {
      console.log('Updating booking:', bookingId, 'with data:', updateData);
      
      const response = await fetch(`${API_BASE_URL}/bookings/${encodeURIComponent(bookingId)}`, {
        method: 'PUT',
        headers: createHeaders(),
        body: JSON.stringify(updateData)
      });
      
      const data = await handleApiResponse(response);
      console.log('Update booking response:', data);
      
      return {
        success: true,
        booking: data.booking || data,
        message: 'Booking updated successfully'
      };
    } catch (error) {
      console.error('Error updating booking:', error);
      return {
        success: false,
        error: error.message || 'Failed to update booking'
      };
    }
  },

  async cancelBooking(bookingId) {
    try {
      console.log('Cancelling booking:', bookingId);
      
      // Try DELETE method first
      const response = await fetch(`${API_BASE_URL}/bookings/${encodeURIComponent(bookingId)}`, {
        method: 'DELETE',
        headers: createHeaders()
      });
      
      const data = await handleApiResponse(response);
      console.log('Cancel booking response:', data);
      
      return {
        success: true,
        message: 'Booking cancelled successfully'
      };
    } catch (error) {
      console.error('Error cancelling booking:', error);
      return {
        success: false,
        error: error.message || 'Failed to cancel booking'
      };
    }
  }
};