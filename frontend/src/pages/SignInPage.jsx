import React, { useState } from 'react';
import { Lock, AlertCircle, CheckCircle } from 'lucide-react';
import { authenticateFactor1, authenticateFactor2, authenticateFactor3, authUtils, generateCipherChallenge } from '../config/api';
import { showNotification } from '../components/SuccessNotification';

const SignInPage = ({ setCurrentPage, setIsLoggedIn, setLoggedInUser }) => {
  // Authentication step management (1: credentials, 2: security question, 3: cipher)
  const [step, setStep] = useState(1);
  
  // Form data for all authentication steps
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    securityAnswer: '',
    cipherText: ''
  });
  
  // Session data received from backend during authentication flow
  const [sessionData, setSessionData] = useState({
    sessionId: '',
    securityQuestion: '',
    userType: '',
    userId: '',
    cipherChallenge: '',
    expectedAnswer: ''
  });

  // Error handling and loading states
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);

  // Handle input changes and clear related errors
  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    
    // Clear field-specific and general errors when user types
    if (errors[e.target.name]) {
      setErrors({ ...errors, [e.target.name]: '' });
    }
    if (errors.general) {
      setErrors({ ...errors, general: '' });
    }
  };

  // First factor authentication: email and password validation
  const handleFactor1 = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrors({});
    
    // Validate required fields
    if (!formData.email || !formData.password) {
      setErrors({ general: 'Please enter both email and password' });
      setIsLoading(false);
      return;
    }
    
    // Validate email format
    if (!authUtils.validateEmail(formData.email)) {
      setErrors({ email: 'Please enter a valid email address' });
      setIsLoading(false);
      return;
    }
    
    try {
      // Call backend authentication service
      const result = await authenticateFactor1(formData.email, formData.password);
      
      if (result.success) {
        // Store session data for next authentication step
        setSessionData({
          sessionId: result.data.sessionId,
          securityQuestion: result.data.securityQuestion,
          userType: result.data.userType,
          userId: result.data.userId
        });
        setStep(2);
        setErrors({});
        showNotification('Email and password verified successfully', 'success');
      } else {
        setErrors({ general: result.error });
      }
    } catch (error) {
      setErrors({ general: 'Authentication failed. Please try again.' });
    } finally {
      setIsLoading(false);
    }
  };

  // Second factor authentication: security question validation
  const handleFactor2 = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrors({});
    
    // Validate security answer input
    if (!formData.securityAnswer) {
      setErrors({ securityAnswer: 'Please provide your security answer' });
      setIsLoading(false);
      return;
    }
    
    const trimmedAnswer = formData.securityAnswer.trim();
    if (trimmedAnswer.length < 1) {
      setErrors({ securityAnswer: 'Security answer cannot be empty' });
      setIsLoading(false);
      return;
    }
    
    try {
      // Call backend security question validation
      const result = await authenticateFactor2(sessionData.sessionId, formData.securityAnswer);
      
      if (result.success) {
        // Use the cipher challenge from the API response
        setSessionData(prev => ({
          ...prev,
          cipherChallenge: result.data.cipherChallenge,
          expectedAnswer: result.data.expectedAnswer,
          challengeId: result.data.challengeId,
          hint: result.data.hint,
          shift: result.data.shift
        }));
        setStep(3);
        setErrors({});
        showNotification('Security question answered correctly', 'success');
      } else {
        // Handle session expiration by resetting to first step
        if (result.error.includes('start over')) {
          resetAuthenticationFlow();
        }
        setErrors({ general: result.error });
      }
    } catch (error) {
      setErrors({ general: 'Authentication failed. Please try again.' });
    } finally {
      setIsLoading(false);
    }
  };

  // Third factor authentication: Caesar cipher challenge
  const handleFactor3 = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setErrors({});
    
    // Validate cipher input
    if (!formData.cipherText) {
      setErrors({ cipherText: 'Please provide the decoded message' });
      setIsLoading(false);
      return;
    }
    
    // Client-side validation first if we have the expected answer
    if (sessionData.expectedAnswer) {
      const userAnswer = formData.cipherText.trim().toUpperCase();
      const expectedAnswer = sessionData.expectedAnswer.toUpperCase();
      
      // Client-side validation for better user experience
      
      if (userAnswer !== expectedAnswer) {
        setErrors({ cipherText: `Incorrect answer. Try again!` });
        setIsLoading(false);
        return;
      }
    }
    
    try {
      // Call backend cipher validation
      const result = await authenticateFactor3(sessionData.sessionId, formData.cipherText);
      
      if (result.success) {
        // Authentication completed successfully
        const user = result.data.user;
        const authState = {
          isLoggedIn: true,
          user: user,
          token: result.data.token,
          refreshToken: result.data.refreshToken,
          loginTime: new Date().toISOString()
        };
        
        // Store authentication state in local storage
        authUtils.setAuthState(authState);
        
        // Update application state
        setLoggedInUser(user);
        setIsLoggedIn(true);
        
        // Show success notification
        showNotification(`Welcome back, ${user.firstName || user.name}! Authentication completed successfully.`, 'success');
        
        // Navigate to appropriate dashboard
        setCurrentPage('dashboard');
        
      } else {
        // Handle session expiration
        if (result.error.includes('start over')) {
          resetAuthenticationFlow();
        }
        setErrors({ general: result.error });
      }
    } catch (error) {
      setErrors({ general: 'Authentication failed. Please try again.' });
    } finally {
      setIsLoading(false);
    }
  };

  // Main form submission handler based on current step
  const handleSubmit = (e) => {
    e.preventDefault();
    
    switch(step) {
      case 1:
        handleFactor1(e);
        break;
      case 2:
        handleFactor2(e);
        break;
      case 3:
        handleFactor3(e);
        break;
      default:
        break;
    }
  };

  // Navigate back to previous authentication step
  const handleBackStep = () => {
    if (step > 1) {
      setStep(step - 1);
      setErrors({});
      
      // Clear form data for the step we're leaving
      if (step === 2) {
        setFormData(prev => ({ ...prev, securityAnswer: '' }));
      } else if (step === 3) {
        setFormData(prev => ({ ...prev, cipherText: '' }));
      }
    }
  };

  // Reset entire authentication flow to initial state
  const resetAuthenticationFlow = () => {
    setStep(1);
    setFormData({
      email: '',
      password: '',
      securityAnswer: '',
      cipherText: ''
    });
    setSessionData({
      sessionId: '',
      securityQuestion: '',
      userType: '',
      userId: '',
      cipherChallenge: '',
      expectedAnswer: ''
    });
    setErrors({});
  };

  // Convert security question key to readable text
  const getSecurityQuestionText = (questionKey) => {
    const questions = {
      'pet': 'What was the name of your first pet?',
      'school': 'What elementary school did you attend?',
      'city': 'In what city were you born?'
    };
    return questions[questionKey] || sessionData.securityQuestion || 'Security Question';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-teal-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          {/* Authentication header with lock icon */}
          <div className="flex justify-center mb-6">
            <div className="bg-gradient-to-r from-emerald-600 to-cyan-600 p-3 rounded-full">
              <Lock className="h-8 w-8 text-white" />
            </div>
          </div>
          <h2 className="text-center text-3xl font-extrabold text-gray-900">Sign in to your account</h2>
          <p className="mt-2 text-center text-sm text-gray-600">Multi-factor authentication required</p>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-8">
          {/* Step progress indicators */}
          <div className="flex justify-center mb-8 space-x-4">
            {[1, 2, 3].map((s) => (
              <div
                key={s}
                className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                  s === step
                    ? 'bg-emerald-600 text-white ring-4 ring-emerald-200'
                    : s < step
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-200 text-gray-600'
                }`}
              >
                {s < step ? <CheckCircle className="h-5 w-5" /> : s}
              </div>
            ))}
          </div>

          {/* Step labels */}
          <div className="flex justify-center mb-6 space-x-8">
            <div className="text-center">
              <p className={`text-xs font-medium ${step >= 1 ? 'text-emerald-600' : 'text-gray-500'}`}>
                Email & Password
              </p>
            </div>
            <div className="text-center">
              <p className={`text-xs font-medium ${step >= 2 ? 'text-emerald-600' : 'text-gray-500'}`}>
                Security Question
              </p>
            </div>
            <div className="text-center">
              <p className={`text-xs font-medium ${step >= 3 ? 'text-emerald-600' : 'text-gray-500'}`}>
                Caesar Cipher
              </p>
            </div>
          </div>

          {/* Error display with contextual help */}
          {errors.general && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
              <div className="flex items-start">
                <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 mr-2 flex-shrink-0" />
                <div className="flex-grow">
                  <p className="text-sm text-red-600">{errors.general}</p>
                  {errors.general.includes('User not found') && (
                    <p className="text-xs text-gray-500 mt-1">
                      If you just signed up, please wait 30-60 seconds and try again.
                    </p>
                  )}
                  {errors.general.includes('start over') && (
                    <div className="text-xs text-gray-500 mt-1">
                      <button
                        type="button"
                        onClick={resetAuthenticationFlow}
                        className="text-emerald-600 hover:text-emerald-700 underline mt-1"
                      >
                        Start over
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <form className="space-y-6" onSubmit={handleSubmit}>
            {/* Step 1: Email and Password Authentication */}
            {step === 1 && (
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Step 1: Email & Password</h3>
                <div className="space-y-4">
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                      Email address
                    </label>
                    <input
                      id="email"
                      name="email"
                      type="email"
                      required
                      value={formData.email}
                      onChange={handleInputChange}
                      disabled={isLoading}
                      className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-100 ${
                        errors.email ? 'border-red-300' : ''
                      }`}
                      placeholder="Enter your email"
                    />
                    {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
                  </div>
                  <div>
                    <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                      Password
                    </label>
                    <input
                      id="password"
                      name="password"
                      type="password"
                      required
                      value={formData.password}
                      onChange={handleInputChange}
                      disabled={isLoading}
                      className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-100 ${
                        errors.password ? 'border-red-300' : ''
                      }`}
                      placeholder="Enter your password"
                    />
                    {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Security Question Validation */}
            {step === 2 && (
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Step 2: Security Question</h3>
                <div className="space-y-4">
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-700 font-medium">
                      {getSecurityQuestionText(sessionData.securityQuestion)}
                    </p>
                  </div>
                  <div>
                    <label htmlFor="securityAnswer" className="block text-sm font-medium text-gray-700">
                      Your Answer
                    </label>
                    <input
                      id="securityAnswer"
                      name="securityAnswer"
                      type="text"
                      required
                      value={formData.securityAnswer}
                      onChange={handleInputChange}
                      disabled={isLoading}
                      className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-100 ${
                        errors.securityAnswer ? 'border-red-300' : ''
                      }`}
                      placeholder="Enter your security answer"
                    />
                    {errors.securityAnswer && <p className="mt-1 text-xs text-red-600">{errors.securityAnswer}</p>}
                  </div>
                </div>
              </div>
            )}

            {/* Step 3: Caesar Cipher Challenge */}
            {step === 3 && (
              <div>
                <h3 className="text-lg font-medium text-gray-900 mb-4">Step 3: Caesar Cipher</h3>
                <div className="space-y-4">
                  <div className="bg-gray-50 p-4 rounded-lg">
                    <p className="text-sm text-gray-700 font-medium mb-2">
                      Decode this message:
                    </p>
                    <p className="text-lg font-mono bg-white p-2 rounded border">
                      {sessionData.cipherChallenge || 'ZHOFRPH'}
                    </p>
                    <p className="text-xs text-gray-500 mt-2">
                      {sessionData.hint || 'Shift each letter 3 positions backward in the alphabet'}
                    </p>
                    {/* Debug information removed for production */}
                  </div>
                  <div>
                    <label htmlFor="cipherText" className="block text-sm font-medium text-gray-700">
                      Decoded Message
                    </label>
                    <input
                      id="cipherText"
                      name="cipherText"
                      type="text"
                      required
                      value={formData.cipherText}
                      onChange={handleInputChange}
                      disabled={isLoading}
                      className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 disabled:bg-gray-100 ${
                        errors.cipherText ? 'border-red-300' : ''
                      }`}
                      placeholder="Enter the decoded message"
                    />
                    {errors.cipherText && <p className="mt-1 text-xs text-red-600">{errors.cipherText}</p>}
                    
                    {/* Cipher helper */}
                    <div className="mt-2 p-2 bg-blue-50 rounded text-xs text-blue-700">
                      <p className="font-medium">Cipher Help:</p>
                      <p>• For each letter, move {sessionData.shift || 3} positions backward in the alphabet</p>
                      <p>• Example: Z → W, Y → V, X → U</p>
                      <p>• Enter your answer in UPPERCASE letters</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Navigation buttons */}
            <div className="flex justify-between">
              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={() => setCurrentPage('home')}
                  disabled={isLoading}
                  className="text-gray-600 hover:text-gray-900 font-medium disabled:opacity-50"
                >
                  Back to Home
                </button>
                {step > 1 && (
                  <button
                    type="button"
                    onClick={handleBackStep}
                    disabled={isLoading}
                    className="text-emerald-600 hover:text-emerald-700 font-medium disabled:opacity-50"
                  >
                    Previous Step
                  </button>
                )}
              </div>
              
              <button
                type="submit"
                disabled={isLoading}
                className={`px-6 py-2 rounded-lg font-medium transition-colors disabled:opacity-50 ${
                  step === 3
                    ? 'bg-teal-600 text-white hover:bg-teal-700 disabled:bg-teal-400'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700 disabled:bg-emerald-400'
                }`}
              >
                {isLoading 
                  ? 'Authenticating...' 
                  : step === 3 
                    ? 'Sign In' 
                    : 'Next Step'
                }
              </button>
            </div>
          </form>

          {/* Sign up link */}
          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Don't have an account?{' '}
              <button
                onClick={() => setCurrentPage('signup')}
                className="text-emerald-600 hover:text-emerald-700 font-medium"
              >
                Sign up here
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignInPage;
