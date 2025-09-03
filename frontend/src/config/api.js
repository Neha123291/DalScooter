/**
 * API Configuration for DALScooter Frontend
 * 
 * This file centralizes all API configuration including endpoints, authentication,
 * and utility functions for communicating with the backend services.
 * 
 * The configuration uses the deployed AWS API Gateway endpoint directly
 * and provides comprehensive error handling for all API interactions.
 * 
 * Team: DALScooter Team 17
 * Course: CSCI 5410 - Serverless Computing
 */

const API_CONFIG = {
  BASE_URL: import.meta.env.VITE_API_URL || '',
  COGNITO: {
    USER_POOL_ID: import.meta.env.VITE_USER_POOL_ID || 'us-east-1_JbetGR4Va',
    CLIENT_ID: import.meta.env.VITE_CLIENT_ID || '6iihmt19ho9u200thpj6l9ooa0',
    REGION: import.meta.env.VITE_REGION || 'us-east-1',
  },
  
  // Virtual Assistant configuration
  LEX: {
    BOT_ID: import.meta.env.VITE_LEX_BOT_ID || 'Z4TCINPLPD',
    REGION: import.meta.env.VITE_REGION || 'us-east-1',

  },
  // API endpoint definitions - all paths are relative to BASE_URL
  ENDPOINTS: {
    // Authentication endpoints for multi-factor authentication
    SIGNUP: '/auth/signup',              // User registration
    FACTOR1_AUTH: '/auth/factor1',       // Email/password authentication
    FACTOR2_AUTH: '/auth/factor2',       // Security question validation
    FACTOR3_AUTH: '/auth/factor3',       // Caesar cipher challenge
    
    // Booking management endpoints
    BOOKINGS: '/bookings',               // CRUD operations for bookings
    BOOKING_BY_ID: '/bookings',          // Individual booking operations
    
    // Bike management endpoints
    BIKES: '/bikes',                     // CRUD operations for bikes
    BIKE_BY_ID: '/bikes',                // Individual bike operations
    
    // Customer support messaging endpoints
    SUBMIT_CONCERN: '/messages/submit-concern',  // Submit customer support request
    RESPOND_CONCERN: '/messages/respond',        // Franchise operator response
    MESSAGE_HISTORY: '/messages/history',        // Retrieve message history

    //Feedback
    FEEDBACK: '/feedback',
    
    // System health and monitoring
    HEALTH: '/health',                   // API health check
  },
  // Default HTTP headers for all API requests
  DEFAULT_HEADERS: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',  // Help identify AJAX requests
  },
  
  // Request timeout in milliseconds (30 seconds)
  TIMEOUT: 30000,
};

/**
 * Get authentication token from local storage
 * @returns {string|null} - The authentication token or null if not found
 */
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

/**
 * Generic API request function with comprehensive error handling
 * 
 * This function handles all HTTP requests to the backend API with:
 * - Automatic URL construction
 * - Request/response logging for debugging
 * - Error handling and user-friendly error messages
 * - JSON parsing with fallback handling
 * 
 * @param {string} endpoint - API endpoint path (relative to BASE_URL)
 * @param {object} options - Request options (method, headers, body, etc.)
 * @returns {object} - Standardized response object with success/error status
 */
export const apiRequest = async (endpoint, options = {}) => {
  const url = `${API_CONFIG.BASE_URL}${endpoint}`;
  console.log('API Request Debug:', {
    BASE_URL: API_CONFIG.BASE_URL,
    endpoint: endpoint,
    fullUrl: url,
    mode: import.meta.env.MODE
  });
  const config = {
    method: 'GET',
    timeout: API_CONFIG.TIMEOUT,
    headers: { ...API_CONFIG.DEFAULT_HEADERS, ...options.headers },
    ...options,
  };

  try {
    // Execute the HTTP request
    const response = await fetch(url, config);
    
    // Parse response with error handling for non-JSON responses
    let data;
    const responseText = await response.text();
    
    try {
      // Handle empty responses
      if (!responseText || responseText.trim() === '') {
        data = { message: 'Empty response', success: true };
      } else {
        data = JSON.parse(responseText);
      }
    } catch (jsonError) {
      // If response indicates an error but JSON is malformed, try to extract useful info
      if (response.status >= 400) {
        return { success: false, error: `Server error (${response.status}): ${response.statusText}` };
      }
      
      throw new Error(`Invalid JSON response from ${endpoint}: ${response.statusText}`);
    }
    
    if (!response.ok) {
      // Handle Lambda error responses (AWS API Gateway returns error details in body)
      const errorMessage = data.error || data.message || `HTTP error! status: ${response.status}`;
      return { success: false, error: errorMessage };
    }
    
    // Return successful response with data
    return { success: true, data };
  } catch (error) {
    // Provide user-friendly error messages for common network issues
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      return { success: false, error: 'Network error: Please check your internet connection' };
    } else if (error.name === 'AbortError') {
      return { success: false, error: 'Request timeout: The server took too long to respond' };
    }
    
    return { success: false, error: error.message || 'An unexpected error occurred' };
  }
};

/**
 * Authenticated API request function for protected endpoints
 * 
 * This function automatically includes the Bearer token for authenticated requests
 * and handles authentication errors appropriately.
 * 
 * @param {string} endpoint - API endpoint path (relative to BASE_URL)
 * @param {object} options - Request options (method, headers, body, etc.)
 * @returns {object} - Standardized response object with success/error status
 */
export const authenticatedApiRequest = async (endpoint, options = {}) => {
  const token = getAuthToken();
  
  if (!token) {
    return { 
      success: false, 
      error: 'Authentication required. Please log in again.',
      requiresAuth: true 
    };
  }

  const url = `${API_CONFIG.BASE_URL}${endpoint}`;
  const config = {
    method: 'GET',
    timeout: API_CONFIG.TIMEOUT,
    headers: { 
      ...API_CONFIG.DEFAULT_HEADERS, 
      'Authorization': `Bearer ${token}`,
      ...options.headers 
    },
    ...options,
  };

  try {
    // Execute the HTTP request
    const response = await fetch(url, config);
    
    // Parse response with error handling for non-JSON responses
    let data;
    const responseText = await response.text();
    
    try {
      // Handle empty responses
      if (!responseText || responseText.trim() === '') {
        data = { message: 'Empty response', success: true };
      } else {
        data = JSON.parse(responseText);
      }
    } catch (jsonError) {
      // If response indicates an error but JSON is malformed, try to extract useful info
      if (response.status >= 400) {
        return { success: false, error: `Server error (${response.status}): ${response.statusText}` };
      }
      
      throw new Error(`Invalid JSON response from ${endpoint}: ${response.statusText}`);
    }
    
    if (!response.ok) {
      // Handle authentication errors
      if (response.status === 401) {
        return { 
          success: false, 
          error: 'Authentication expired. Please log in again.',
          requiresAuth: true 
        };
      }
      
      // Handle Lambda error responses (AWS API Gateway returns error details in body)
      const errorMessage = data.error || data.message || `HTTP error! status: ${response.status}`;
      return { success: false, error: errorMessage };
    }
    
    // Return successful response with data
    return { success: true, data };
  } catch (error) {
    // Provide user-friendly error messages for common network issues
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      return { success: false, error: 'Network error: Please check your internet connection' };
    } else if (error.name === 'AbortError') {
      return { success: false, error: 'Request timeout: The server took too long to respond' };
    }
    
    return { success: false, error: error.message || 'An unexpected error occurred' };
  }
};

/**
 * MULTI-FACTOR AUTHENTICATION IMPLEMENTATION
 * 
 * The DALScooter application uses a 3-factor authentication system:
 * Factor 1: Email/Password via AWS Cognito
 * Factor 2: Security Question stored in DynamoDB
 * Factor 3: Caesar Cipher challenge solved by user
 */

/**
 * First factor authentication using AWS Cognito
 * Validates user credentials and initiates the authentication session
 * 
 * @param {string} email - User's email address
 * @param {string} password - User's password
 * @returns {object} - Authentication result with session data or error
 */
export const authenticateFactor1 = async (email, password) => {
  try {
    // Call AWS Cognito authentication via Lambda function
    const response = await apiRequest(API_CONFIG.ENDPOINTS.FACTOR1_AUTH, {
      method: 'POST',
      body: JSON.stringify({
        email: email.trim().toLowerCase(),
        password: password,
        userPoolId: API_CONFIG.COGNITO.USER_POOL_ID,
        clientId: API_CONFIG.COGNITO.CLIENT_ID,
      }),
    });

    if (response.success) {
      // Return session data for next step
      return {
        success: true,
        data: {
          sessionId: response.data.sessionId,
          securityQuestion: response.data.securityQuestion,
          userType: response.data.userType,
          userId: response.data.userId,
        },
        message: 'Factor 1 authentication successful'
      };
    } else {
      // Handle specific error messages from Lambda
      let errorMessage = response.error;
      
      // Map common error patterns to user-friendly messages
      if (response.error.includes('User not found')) {
        errorMessage = 'User not found. Please check your email or sign up first.';
      } else if (response.error.includes('Invalid email or password') || 
                 response.error.includes('NotAuthorizedException') ||
                 response.error.includes('authentication failed')) {
        errorMessage = 'Invalid email or password. Please try again.';
      } else if (response.error.includes('UserNotConfirmedException') || 
                 response.error.includes('verify your email')) {
        errorMessage = 'Please verify your email before signing in.';
      } else if (response.error.includes('TooManyRequestsException') ||
                 response.error.includes('too many')) {
        errorMessage = 'Too many login attempts. Please wait before trying again.';
      } else if (response.error.includes('UserNotFoundException')) {
        errorMessage = 'User not found. Please check your email or sign up first.';
      } else if (response.error.includes('Password attempts exceeded')) {
        errorMessage = 'Account temporarily locked. Please try again later.';
      }
      
      return { success: false, error: errorMessage };
    }
  } catch (error) {
    console.error('Factor1 Authentication Error:', error);
    return { 
      success: false, 
      error: 'Authentication service unavailable. Please try again later.' 
    };
  }
};

export const authenticateFactor2 = async (sessionId, securityAnswer) => {
  try {
    // Validate security answer against DynamoDB via Lambda
    const response = await apiRequest(API_CONFIG.ENDPOINTS.FACTOR2_AUTH, {
      method: 'POST',
      body: JSON.stringify({
        sessionId: sessionId,
        securityAnswer: securityAnswer.trim(),
      }),
    });

    if (response.success) {
      // Use the cipher challenge from the backend instead of generating locally
      // The backend should provide the cipher challenge for consistency
      let cipherChallenge = response.data.cipherClue || 'ZHOFRPH';
      let expectedAnswer = 'WELCOME'; // Default fallback
      let shift = 3;
      let hint = 'Shift each letter 3 positions backward in the alphabet';
      
      // If backend provides cipher challenge, use it
      if (response.data.cipherClue) {
        let cipherText = response.data.cipherClue;
        
        // Extract cipher text from the clue if it's a description
        if (typeof cipherText === 'string' && cipherText.includes(':')) {
          // Handle format like "Decode this message with shift 3: ZHOFRPH"
          const parts = cipherText.split(':');
          if (parts.length > 1) {
            const firstPart = parts[0]; // "Decode this message with shift 3"
            cipherText = parts[parts.length - 1].trim(); // "ZHOFRPH"
            
            // Extract shift from the description
            const shiftMatch = firstPart.match(/shift (\d+)/);
            if (shiftMatch) {
              shift = parseInt(shiftMatch[1]);
            }
          }
        }
        
        cipherChallenge = cipherText;
        
        // Try to decode it to get the expected answer
        try {
          const { decodeCaesarCipher } = await import('../utils/cipher');
          
          // If we found a shift in the description, use it
          if (shift > 0) {
            expectedAnswer = decodeCaesarCipher(cipherChallenge, shift);
            hint = `Shift each letter ${shift} positions backward in the alphabet`;
          } else {
            // Try different shift values to find the right one
            for (let testShift = 1; testShift <= 25; testShift++) {
              const decoded = decodeCaesarCipher(cipherChallenge, testShift);
              // Check if decoded result looks like a word
              if (/^[A-Z]+$/.test(decoded) && decoded.length >= 3 && decoded.length <= 12) {
                expectedAnswer = decoded;
                shift = testShift;
                hint = `Shift each letter ${testShift} positions backward in the alphabet`;
                break;
              }
            }
          }
          

          
        } catch (cipherError) {
          console.warn('Could not decode cipher challenge:', cipherError);
        }
      }
      
      return {
        success: true,
        data: {
          sessionId: response.data.sessionId,
          // Use backend cipher challenge to ensure consistency
          cipherChallenge: cipherChallenge,
          expectedAnswer: expectedAnswer,
          shift: shift,
          hint: hint,
          challengeId: response.data.challengeId || 1
        },
        message: 'Factor 2 authentication successful'
      };
    } else {
      let errorMessage = 'Incorrect security answer';
      if (response.error.includes('SessionExpired') || response.error.includes('Session has expired')) {
        errorMessage = 'Session expired. Please start over.';
      } else if (response.error.includes('InvalidSession') || response.error.includes('Invalid session')) {
        errorMessage = 'Invalid session. Please start over.';
      } else if (response.error.includes('TooManyAttempts')) {
        errorMessage = 'Too many incorrect attempts. Please start over.';
      } else if (response.error.includes('start authentication from the beginning')) {
        errorMessage = 'Session expired. Please start over.';
      }
      
      return { success: false, error: errorMessage };
    }
  } catch (error) {
    console.error('Factor2 Authentication Error:', error);
    return { 
      success: false, 
      error: 'Authentication service unavailable. Please try again later.' 
    };
  }
};

export const authenticateFactor3 = async (sessionId, cipherAnswer) => {
  try {
    // Factor 3 authentication: Caesar cipher challenge
    
    // Validate Caesar cipher solution via Lambda
    const response = await apiRequest(API_CONFIG.ENDPOINTS.FACTOR3_AUTH, {
      method: 'POST',
      body: JSON.stringify({
        sessionId: sessionId,
        cipherText: cipherAnswer.trim().toUpperCase(),
      }),
    });
    
    // Process authentication response

    if (response.success) {
      // Factor3 Lambda returns: authToken, idToken, userType, userId, email
      const authToken = response.data.authToken;
      const idToken = response.data.idToken;
      const userType = response.data.userType || 'customer';
      const userId = response.data.userId;
      const email = response.data.email;
      const franchiseId = response.data.franchiseId
      
      return {
        success: true,
        data: {
          user: {
            userId: userId,  // Include userId in user object
            email: email,
            userType: userType,
            firstName: email ? email.split('@')[0] : 'User',
            name: email ? email.split('@')[0] : 'User',
            franchiseId: franchiseId
          },
          token: authToken,
          refreshToken: idToken,
        },
        message: 'Authentication completed successfully'
      };
    } else {
      let errorMessage = 'Incorrect cipher solution';
      if (response.error.includes('SessionExpired') || response.error.includes('Invalid session')) {
        errorMessage = 'Session expired. Please start over.';
      } else if (response.error.includes('InvalidSession')) {
        errorMessage = 'Invalid session. Please start over.';
      } else if (response.error.includes('TooManyAttempts')) {
        errorMessage = 'Too many incorrect attempts. Please start over.';
      } else if (response.error.includes('Previous factors not completed')) {
        errorMessage = 'Session expired. Please start over.';
      }
      
      // Log authentication failure for debugging
      
      return { success: false, error: errorMessage };
    }
  } catch (error) {
    console.error('Factor3 Authentication Error:', error);
    return { 
      success: false, 
      error: 'Authentication service unavailable. Please try again later.' 
    };
  }
};

// Generate cipher challenge using local cipher utility
export const generateCipherChallenge = async (sessionId) => {
  try {
    // Import cipher utility for random challenge generation
    const { getRandomCipherChallenge } = await import('../utils/cipher');
    const challenge = getRandomCipherChallenge();
    
    return {
      success: true,
      cipherText: challenge.encrypted,
      shift: challenge.shift,
      hint: challenge.hint,
      expectedAnswer: challenge.answer,
      challengeId: challenge.id,
      message: 'Cipher challenge generated successfully'
    };
  } catch (error) {
    // Fallback to default challenge if import fails
    return {
      success: true,
      cipherText: 'ZHOFRPH',
      shift: 3,
      hint: 'Shift each letter 3 positions backward in the alphabet',
      expectedAnswer: 'WELCOME',
      challengeId: 1,
      message: 'Default cipher challenge generated'
    };
  }
};

export const formatSignupData = (userData) => {
  return {
    email: userData.email?.trim().toLowerCase(),
    password: userData.password,
    confirmPassword: userData.confirmPassword,
    fullName: `${userData.firstName?.trim()} ${userData.lastName?.trim()}`.trim(),
    firstName: userData.firstName?.trim(),
    lastName: userData.lastName?.trim(),
    phone: userData.phone?.trim(),
    userType: userData.userType || 'customer',
    franchiseName: userData.franchiseName?.trim() || null,
    securityQuestion: userData.securityQuestion,
    securityAnswer: userData.securityAnswer?.trim(),
    timestamp: new Date().toISOString(),
    userId: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    isActive: true,
    createdAt: new Date().toISOString(),
  };
};

export const signupUser = async (userData) => {
  try {
    const requestData = userData.userId ? userData : formatSignupData(userData);
    
    // Validate required fields before sending
    const requiredFields = ['firstName', 'lastName', 'email', 'password', 'confirmPassword', 'securityQuestion', 'securityAnswer'];
    const missingFields = requiredFields.filter(field => !requestData[field] || requestData[field].toString().trim() === '');
    
    if (missingFields.length > 0) {
      return {
        success: false,
        error: `Missing required fields: ${missingFields.join(', ')}`
      };
    }

    // Validate password match
    if (requestData.password !== requestData.confirmPassword) {
      return {
        success: false,
        error: 'Passwords do not match'
      };
    }

    // Call signup API - this should create user in Cognito and DynamoDB
    const response = await apiRequest(API_CONFIG.ENDPOINTS.SIGNUP, {
      method: 'POST',
      body: JSON.stringify(requestData),
    });

    if (response.success) {
      return {
        success: true,
        data: response.data,
        message: 'User registration successful. Please check your email to verify your account.'
      };
    } else {
      // Handle specific signup errors
      let errorMessage = response.error;
      if (response.error.includes('UsernameExistsException')) {
        errorMessage = 'An account with this email already exists. Please use a different email or sign in.';
      } else if (response.error.includes('InvalidPasswordException')) {
        errorMessage = 'Password does not meet requirements. Please use a stronger password.';
      } else if (response.error.includes('InvalidParameterException')) {
        errorMessage = 'Invalid email format. Please check your email address.';
      }
      
      return { success: false, error: errorMessage };
    }
  } catch (error) {
    return { 
      success: false, 
      error: 'Registration service unavailable. Please try again later.' 
    };
  }
};

// Message Passing Functions - Updated for new API paths
export const submitCustomerConcern = async (concernData) => {
  try {
    const requestData = {
      booking_reference: concernData.bookingReference,
      customer_id: concernData.customerId,
      concern_message: concernData.message,
      priority: concernData.priority || 'medium',
      category: concernData.category || 'general',
      subject: concernData.subject || 'Customer Concern',
      timestamp: new Date().toISOString()
    };
    
    // Try multiple endpoints if the primary one fails
    const endpoints = [
      API_CONFIG.ENDPOINTS.SUBMIT_CONCERN,
      '/messages/submit',
      '/submit-concern',
      '/concerns'
    ];
    
    let lastError = null;
    
    for (const endpoint of endpoints) {
      try {
        const response = await apiRequest(endpoint, {
          method: 'POST',
          body: JSON.stringify(requestData),
        });
        
        if (response.success) {
          return { success: true, data: response.data, message: 'Concern submitted successfully' };
        } else {
          lastError = response.error;
        }
      } catch (error) {
        console.error('Error with endpoint', endpoint, ':', error);
        lastError = error.message;
      }
    }
    
    return { success: false, error: lastError || 'Failed to submit concern to any endpoint' };
  } catch (error) {
    console.error('Submit concern error:', error);
    return { success: false, error: 'Failed to submit concern' };
  }
};

export const getFranchiseMessages = async (franchiseId) => {
  try {
    console.log('Fetching franchise messages for:', franchiseId);
    
    // Try multiple endpoint patterns to get messages
    const endpoints = [
      `${API_CONFIG.ENDPOINTS.MESSAGE_HISTORY}?userId=${franchiseId}&userType=franchise`,
    ];
    
    let lastError = null;
    
    for (const endpoint of endpoints) {
      try {
        console.log('Trying endpoint:', endpoint);
        const response = await apiRequest(endpoint, {
          method: 'GET',
        });
        
        if (response.success) {
          console.log('Successfully retrieved messages from:', endpoint);
          return { success: true, data: response.data, message: 'Messages retrieved successfully' };
        } else {
          console.log('Failed to get messages from:', endpoint, response.error);
          lastError = response.error;
        }
      } catch (error) {
        console.log('Error with endpoint:', endpoint, error.message);
        lastError = error.message;
      }
    }
    
    return { success: false, error: lastError || 'Failed to retrieve messages from any endpoint' };
  } catch (error) {
    console.error('getFranchiseMessages error:', error);
    return { success: false, error: error.message || 'Failed to retrieve messages' };
  }
};

export const getCustomerMessages = async (customerId) => {
  try {
    console.log('Getting customer messages for:', customerId);
    
    // Try multiple endpoint patterns to get customer messages
    const endpoints = [
      `/messages/history?userId=${customerId}&userType=customer`
    ];
    
    let allMessages = [];
    
    for (const endpoint of endpoints) {
      try {
        console.log('Trying customer messages endpoint:', endpoint);
        
        const response = await apiRequest(endpoint, {
          method: 'GET',
        });
        
        if (response.success) {
          console.log('Successfully retrieved customer messages from:', endpoint);
          let messages = response.data?.messages || response.data?.Items || response.data || [];
          
          // Filter for messages related to this customer
          const customerMessages = messages.filter(msg => {
            const msgCustomerId = msg.customerId || msg.customer_id || msg.userId;
            const msgBookingRef = msg.bookingReference || msg.booking_reference;
            
            return msgCustomerId === customerId || 
                   (msgBookingRef && msgBookingRef.includes(customerId)) ||
                   (msg.category === 'franchise_response' && msg.concern_message && msg.concern_message.includes(customerId));
          });
          
          allMessages = [...allMessages, ...customerMessages];
          break; // Stop after first successful response
        } else {
          console.log('Failed to get customer messages from:', endpoint, response.error);
        }
      } catch (error) {
        console.log('Error with customer messages endpoint:', endpoint, error.message);
      }
    }
    
    // Also try to get all messages and filter client-side
    // try {
    //   console.log('Attempting to get all messages and filter for customer...');
      
    //   const allMessagesResponse = await fetch(`${API_CONFIG.BASE_URL}/messages/history`, {
    //     method: 'GET',
    //     headers: API_CONFIG.DEFAULT_HEADERS,
    //   });
      
    //   if (allMessagesResponse.ok) {
    //     const allMessagesData = await allMessagesResponse.json();
    //     const allAvailableMessages = allMessagesData.messages || allMessagesData.Items || allMessagesData || [];
        
    //     // Filter for customer-related messages
    //     const relevantMessages = allAvailableMessages.filter(msg => {
    //       const msgCustomerId = msg.customerId || msg.customer_id || msg.userId;
    //       const isFranchiseResponse = msg.category === 'franchise_response' || 
    //                                  msg.messageType === 'franchise_response' ||
    //                                  (msg.concern_message && msg.concern_message.includes('FRANCHISE RESPONSE:'));
          
    //       // Include customer's own messages and franchise responses
    //       return msgCustomerId === customerId || 
    //              (isFranchiseResponse && (
    //                msg.concern_message?.includes(customerId) ||
    //                msg.response_to_thread ||
    //                msg.threadId
    //              ));
    //     });
        
    //     console.log('Found', relevantMessages.length, 'relevant messages for customer');
    //     allMessages = [...allMessages, ...relevantMessages];
    //   }
    // } catch (fetchError) {
    //   console.log('Could not fetch all messages for filtering:', fetchError);
    // }
    
    // Remove duplicates based on message ID
    const uniqueMessages = allMessages.filter((msg, index, self) => {
      const msgId = msg.id || msg.messageId || msg.messageThreadId || `${msg.timestamp}-${index}`;
      return index === self.findIndex(m => {
        const mId = m.id || m.messageId || m.messageThreadId || `${m.timestamp}-${self.indexOf(m)}`;
        return mId === msgId;
      });
    });
    
    console.log('Final customer messages:', uniqueMessages);
    
    return {
      success: true,
      data: { messages: uniqueMessages },
      message: 'Customer messages retrieved successfully'
    };
    
  } catch (error) {
    console.error('getCustomerMessages error:', error);
    return { success: false, error: error.message || 'Failed to retrieve customer messages' };
  }
};

export const getThreadMessages = async (threadId) => {
  try {
    const response = await apiRequest(`${API_CONFIG.ENDPOINTS.MESSAGE_HISTORY}?threadId=${threadId}`, {
      method: 'GET',
    });
    
    return response.success ?
      { success: true, data: response.data, message: 'Thread messages retrieved successfully' } :
      { success: false, error: response.error || 'Failed to retrieve thread messages' };
  } catch (error) {
    return { success: false, error: error.message || 'Failed to retrieve thread messages' };
  }
};

export const respondToCustomer = async (responseData) => {
  try {
    console.log('Responding to customer with data:', responseData);
    
    // Prepare the request data with the exact format expected by the Lambda
    
    console.log('Request payload for franchise response:', responseData);
    
    // Call the correct API endpoint for franchise responses
    const response = await apiRequest('/messages/respond', {
      method: 'POST',
      body: JSON.stringify(responseData),
    });
    
    console.log('Franchise response result:', response);
    
    if (response.success) {
      return { success: true, data: response.data, message: 'Response sent successfully' };
    } else {
      // If the main endpoint fails, try the submit-concern endpoint as fallback
      console.log('Main endpoint failed, trying fallback method...');
      
      const fallbackData = {
        booking_reference: `thread-${responseData.threadId}`,
        customer_id: responseData.franchiseId,
        concern_message: `FRANCHISE RESPONSE: ${responseData.responseMessage}`,
        priority: 'high',
        category: 'franchise_response',
        subject: 'Franchise Response',
        response_to_thread: responseData.threadId
      };
      
      const fallbackResponse = await apiRequest('/messages/submit-concern', {
        method: 'POST',
        body: JSON.stringify(fallbackData),
      });
      
      if (fallbackResponse.success) {
        return { success: true, data: fallbackResponse.data, message: 'Response sent successfully' };
      }
      
      return { success: false, error: response.error || 'Failed to send franchise response' };
    }
  } catch (error) {
    console.error('Respond to customer error:', error);
    return { success: false, error: error.message || 'Failed to send response' };
  }
};

/**
 * BOOKING API FUNCTIONS - AUTHENTICATED ENDPOINTS
 * 
 * These functions use authenticated requests and require a valid Bearer token
 */

// Get all bookings for the authenticated user
export const getBookings = async () => {
  try {
    const response = await authenticatedApiRequest(API_CONFIG.ENDPOINTS.BOOKINGS, {
      method: 'GET',
    });
    
    return response.success ?
      { success: true, data: response.data, message: 'Bookings retrieved successfully' } :
      { success: false, error: response.error || 'Failed to retrieve bookings' };
  } catch (error) {
    return { success: false, error: error.message || 'Failed to retrieve bookings' };
  }
};

// Create a new booking
export const createBooking = async (bookingData) => {
  try {
    const response = await authenticatedApiRequest(API_CONFIG.ENDPOINTS.BOOKINGS, {
      method: 'POST',
      body: JSON.stringify(bookingData),
    });
    
    return response.success ?
      { success: true, data: response.data, message: 'Booking created successfully' } :
      { success: false, error: response.error || 'Failed to create booking' };
  } catch (error) {
    return { success: false, error: error.message || 'Failed to create booking' };
  }
};

// Update an existing booking
export const updateBooking = async (bookingId, bookingData) => {
  try {
    const response = await authenticatedApiRequest(`${API_CONFIG.ENDPOINTS.BOOKINGS}/${bookingId}`, {
      method: 'PUT',
      body: JSON.stringify(bookingData),
    });
    
    return response.success ?
      { success: true, data: response.data, message: 'Booking updated successfully' } :
      { success: false, error: response.error || 'Failed to update booking' };
  } catch (error) {
    return { success: false, error: error.message || 'Failed to update booking' };
  }
};

// Delete a booking
export const deleteBooking = async (bookingId) => {
  try {
    const response = await authenticatedApiRequest(`${API_CONFIG.ENDPOINTS.BOOKINGS}/${bookingId}`, {
      method: 'DELETE',
    });
    
    return response.success ?
      { success: true, data: response.data, message: 'Booking deleted successfully' } :
      { success: false, error: response.error || 'Failed to delete booking' };
  } catch (error) {
    return { success: false, error: error.message || 'Failed to delete booking' };
  }
};

// Get a specific booking by ID
export const getBookingById = async (bookingId) => {
  try {
    const response = await authenticatedApiRequest(`${API_CONFIG.ENDPOINTS.BOOKINGS}/${bookingId}`, {
      method: 'GET',
    });
    
    return response.success ?
      { success: true, data: response.data, message: 'Booking retrieved successfully' } :
      { success: false, error: response.error || 'Failed to retrieve booking' };
  } catch (error) {
    return { success: false, error: error.message || 'Failed to retrieve booking' };
  }
};

// Bike management functions
export const getBikes = async (filters = {}) => {
  try {
    const queryParams = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        queryParams.append(key, value);
      }
    });

    const endpoint = `${API_CONFIG.ENDPOINTS.BIKES}${queryParams.toString() ? `?${queryParams.toString()}` : ''}`;
    
    const response = await apiRequest(endpoint, {
      method: 'GET',
    });
    
    return response;
  } catch (error) {
    return { success: false, error: error.message || 'Failed to retrieve bikes' };
  }
};

export const createBike = async (bikeData) => {
  try {
    const response = await apiRequest(API_CONFIG.ENDPOINTS.BIKES, {
      method: 'POST',
      body: JSON.stringify(bikeData),
    });
    
    return response;
  } catch (error) {
    return { success: false, error: error.message || 'Failed to create bike' };
  }
};

export const updateBike = async (bikeId, updateData) => {
  try {
    // Add user email to the update data so backend can identify the franchise
    const updateDataWithEmail = {
      ...updateData,
      userEmail: authUtils.getCurrentUser()?.email || 'nehatest@gmail.com'
    };
    
    const response = await apiRequest(`${API_CONFIG.ENDPOINTS.BIKES}/${bikeId}`, {
      method: 'PUT',
      body: JSON.stringify(updateDataWithEmail),
    });
    
    return response;
  } catch (error) {
    return { success: false, error: error.message || 'Failed to update bike' };
  }
};

export const deleteBike = async (bikeId) => {
  try {
    // Add user email to the request body so backend can identify the franchise
    const requestBody = {
      userEmail: authUtils.getCurrentUser()?.email || 'nehatest@gmail.com'
    };
    
    const response = await apiRequest(`${API_CONFIG.ENDPOINTS.BIKES}/${bikeId}`, {
      method: 'DELETE',
      body: JSON.stringify(requestBody),
    });
    
    return response;
  } catch (error) {
    return { success: false, error: error.message || 'Failed to delete bike' };
  }
};

export const authUtils = {
  setAuthState: (authData) => {
    try {
      localStorage.setItem('dalscooter_auth', JSON.stringify(authData));
      return true;
    } catch (error) {
      return false;
    }
  },
  getAuthState: () => {
    try {
      const authData = localStorage.getItem('dalscooter_auth');
      return authData ? JSON.parse(authData) : null;
    } catch (error) {
      return null;
    }
  },
  clearAuthState: () => {
    try {
      localStorage.removeItem('dalscooter_auth');
      return true;
    } catch (error) {
      return false;
    }
  },
  isAuthenticated: () => {
    const authState = authUtils.getAuthState();
    return authState && authState.isLoggedIn === true && authState.token;
  },
  getCurrentUser: () => {
    const authState = authUtils.getAuthState();
    return authState ? authState.user : null;
  },
  validateEmail: (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
  validatePassword: (password) => /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/.test(password),
  generateSessionId: () => `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
};

export const validateEnvironment = () => {
  const required = ['VITE_API_URL', 'VITE_USER_POOL_ID', 'VITE_CLIENT_ID', 'VITE_REGION'];
  const missing = required.filter(key => !import.meta.env[key]);
  if (missing.length > 0) {
    return false;
  }
  return true;
};

export const healthCheck = async () => {
  try {
    const response = await apiRequest(API_CONFIG.ENDPOINTS.HEALTH);
    return response;
  } catch (error) {
    return { success: false, error: 'Health check failed' };
  }
};

export const getFeedbackData = async (franchiseId) => {
  console.log('Fetching feedback data for franchise: ', franchiseId);
  try {
    const response = await apiRequest(`${API_CONFIG.ENDPOINTS.FEEDBACK}/getFeedback`, {
      method: 'POST',
      body: JSON.stringify({ "franchiseId": franchiseId }),
    });
    return response.success ? 
      { success: true, data: response.data, message: 'Feedback data retrieved successfully' } :
      { success: false, error: response.error || 'Failed to retrieve feedback data' };

  } catch (error) {
    console.error('Error fetching feedback data:', error);
    return { success: false, error: 'Failed to fetch feedback data' };
  }
}

export const getFranchiseList = async () => {
  console.log('Fetching franchise list...');
  try {
    const response = await apiRequest('/franchise/list', {
      method: 'GET',
    });
    return response.success ? 
      { success: true, data: response.data, message: 'Franchise list retrieved successfully' } :
      { success: false, error: response.error || 'Failed to retrieve franchise list' };

  } catch (error) {
    console.error('Error fetching franchise list:', error);
    return { success: false, error: 'Failed to fetch franchise list' };
  }
}

export const submitFeedback = async (feedbackData) => {
  try {
    const response = await apiRequest(`${API_CONFIG.ENDPOINTS.FEEDBACK}/submitFeedback`, {
      method: 'POST',
      body: JSON.stringify(feedbackData),
    });
    return response.success ? 
      { success: true, data: response.data, message: 'Feedback submitted successfully' } :
      { success: false, error: response.error || 'Failed to submit feedback' };

  } catch (error) {
    return { success: false, error: 'Failed to submit feedback' };
  }
}

export default API_CONFIG;
