// Registration form for customer/franchise users with input validation and API integration

import React, { useState } from 'react';
import { User, AlertCircle } from 'lucide-react';
import { signupUser, formatSignupData } from '../config/api';

const SignUpPage = ({ setCurrentPage }) => {
  const [userType, setUserType] = useState('customer');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    securityQuestion: '',
    securityAnswer: '',
    franchiseName: ''
  });
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState({});

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    
    // Clear specific error when user starts typing
    if (errors[name]) {
      setErrors({ ...errors, [name]: '' });
    }
    
    // Clear general error as well
    if (errors.general) {
      setErrors({ ...errors, general: '' });
    }
  };

  const handleUserTypeChange = (newType) => {
    setUserType(newType);
    // Clear franchise name if switching away from franchise
    if (newType !== 'franchise') {
      setFormData({ ...formData, franchiseName: '' });
    }
    // Clear any franchise-related errors
    if (errors.franchiseName) {
      setErrors({ ...errors, franchiseName: '' });
    }
  };

  const validateForm = () => {
    const newErrors = {};
    
    // Required fields validation with better error messages
    if (!formData.firstName.trim()) newErrors.firstName = 'First name is required';
    if (!formData.lastName.trim()) newErrors.lastName = 'Last name is required';
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    if (!formData.phone.trim()) newErrors.phone = 'Phone number is required';
    if (!formData.password) newErrors.password = 'Password is required';
    if (!formData.confirmPassword) newErrors.confirmPassword = 'Please confirm your password';
    if (!formData.securityQuestion) newErrors.securityQuestion = 'Please select a security question';
    if (!formData.securityAnswer.trim()) newErrors.securityAnswer = 'Security answer is required';
    
    // Franchise specific validation
    if (userType === 'franchise' && !formData.franchiseName.trim()) {
      newErrors.franchiseName = 'Franchise name is required';
    }
    
    // Password match validation
    if (formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }
    
    // Email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (formData.email && !emailRegex.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }
    
    // Password strength validation
    if (formData.password) {
      if (formData.password.length < 8) {
        newErrors.password = 'Password must be at least 8 characters long';
      } else {
        // Check for at least one uppercase, one lowercase, and one number
        const hasUppercase = /[A-Z]/.test(formData.password);
        const hasLowercase = /[a-z]/.test(formData.password);
        const hasNumber = /\d/.test(formData.password);
        
        if (!hasUppercase || !hasLowercase || !hasNumber) {
          newErrors.password = 'Password must contain at least one uppercase letter, one lowercase letter, and one number';
        }
      }
    }
    
    // Phone number validation (basic)
    if (formData.phone) {
      const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/;
      if (!phoneRegex.test(formData.phone.replace(/\s+/g, ''))) {
        newErrors.phone = 'Please enter a valid phone number';
      }
    }
    
    // Name validation (no numbers or special characters)
    const nameRegex = /^[a-zA-Z\s]+$/;
    if (formData.firstName && !nameRegex.test(formData.firstName)) {
      newErrors.firstName = 'First name should only contain letters';
    }
    if (formData.lastName && !nameRegex.test(formData.lastName)) {
      newErrors.lastName = 'Last name should only contain letters';
    }
    
    // Security answer validation (minimum length)
    if (formData.securityAnswer && formData.securityAnswer.trim().length < 2) {
      newErrors.securityAnswer = 'Security answer must be at least 2 characters long';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Clear any existing errors
    setErrors({});
    
    // Validate form
    if (!validateForm()) {
      // Create a user-friendly error message for missing fields
      const missingFields = [];
      if (!formData.firstName.trim()) missingFields.push('First Name');
      if (!formData.lastName.trim()) missingFields.push('Last Name');
      if (!formData.email.trim()) missingFields.push('Email');
      if (!formData.phone.trim()) missingFields.push('Phone Number');
      if (!formData.password) missingFields.push('Password');
      if (!formData.confirmPassword) missingFields.push('Confirm Password');
      if (!formData.securityQuestion) missingFields.push('Security Question');
      if (!formData.securityAnswer.trim()) missingFields.push('Security Answer');
      if (userType === 'franchise' && !formData.franchiseName.trim()) missingFields.push('Franchise Name');
      
      if (missingFields.length > 0) {
        setErrors({ 
          general: `Please fill in the following required fields: ${missingFields.join(', ')}` 
        });
      }
      
      // Scroll to first error
      const firstErrorElement = document.querySelector('.border-red-300');
      if (firstErrorElement) {
        firstErrorElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return;
    }
    
    setIsLoading(true);
    
    try {
      // Format data for API
      const apiData = {
        ...formatSignupData(formData),
        userType: userType
      };
      
      // Ensure franchise name is included for franchise users
      if (userType === 'franchise' && formData.franchiseName) {
        apiData.franchiseName = formData.franchiseName.trim();
      }
      
      console.log('Submitting signup data:', { ...apiData, password: '[HIDDEN]', confirmPassword: '[HIDDEN]' });
      
      // Call signup API
      const result = await signupUser(apiData);
      
      if (result.success) {
        // Success feedback
        const userTypeText = userType === 'franchise' ? 'Franchise Operator' : 'Customer';
        alert(`Account created successfully!\n\nWelcome ${formData.firstName} ${formData.lastName}!\nYour ${userTypeText} account is ready.\n\nYou can now sign in with your credentials.`);
        
        // Reset form
        setFormData({
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          password: '',
          confirmPassword: '',
          securityQuestion: '',
          securityAnswer: '',
          franchiseName: ''
        });
        
        // Navigate to sign in
        setCurrentPage('signin');
      } else {
        console.error('Signup failed:', result.error);
        
        // Handle specific error types
        if (result.error.includes('already exists') || result.error.includes('duplicate')) {
          setErrors({ 
            email: 'An account with this email already exists',
            general: 'Please use a different email address or sign in if you already have an account.'
          });
        } else if (result.error.includes('password')) {
          setErrors({ 
            password: result.error,
            general: 'Please check your password requirements.'
          });
        } else {
          setErrors({ general: result.error });
        }
      }
      
    } catch (error) {
      console.error('Signup error:', error);
      
      // Handle network errors
      if (error.message.includes('fetch') || error.message.includes('network')) {
        setErrors({ 
          general: 'Network error. Please check your internet connection and try again.' 
        });
      } else {
        setErrors({ 
          general: 'An unexpected error occurred. Please try again.' 
        });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setFormData({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      securityQuestion: '',
      securityAnswer: '',
      franchiseName: ''
    });
    setErrors({});
    setUserType('customer');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 to-teal-100 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8">
        <div>
          <div className="flex justify-center mb-6">
            <div className="bg-gradient-to-r from-emerald-600 to-cyan-600 p-3 rounded-full">
              <User className="h-8 w-8 text-white" />
            </div>
          </div>
          <h2 className="text-center text-3xl font-extrabold text-gray-900">Create your account</h2>
          <p className="mt-2 text-center text-sm text-gray-600">Join DALScooter community today</p>
        </div>

        <div className="bg-white rounded-xl shadow-lg p-8">
          {/* User Type Toggle */}
          <div className="mb-6">
            <label className="block text-sm font-medium text-gray-700 mb-3">Account Type</label>
            <div className="flex space-x-4">
              <button
                type="button"
                onClick={() => handleUserTypeChange('customer')}
                className={`flex-1 py-2 px-4 text-sm font-medium rounded-lg border-2 transition-colors ${
                  userType === 'customer'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-gray-300 text-gray-700 hover:border-gray-400'
                }`}
              >
                Customer
              </button>
              <button
                type="button"
                onClick={() => handleUserTypeChange('franchise')}
                className={`flex-1 py-2 px-4 text-sm font-medium rounded-lg border-2 transition-colors ${
                  userType === 'franchise'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-gray-300 text-gray-700 hover:border-gray-400'
                }`}
              >
                Franchise
              </button>
            </div>
          </div>

          {/* General Error Display */}
          {errors.general && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
              <div className="flex items-start">
                <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 mr-2 flex-shrink-0" />
                <div className="flex-grow">
                  <p className="text-sm text-red-600">{errors.general}</p>
                  {errors.general.includes('email') && (
                    <div className="mt-2">
                      <button
                        onClick={() => setCurrentPage('signin')}
                        className="text-xs text-emerald-600 hover:text-emerald-700 underline"
                      >
                        Already have an account? Sign in here
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="firstName" className="block text-sm font-medium text-gray-700">
                  First Name *
                </label>
                <input
                  id="firstName"
                  name="firstName"
                  type="text"
                  required
                  value={formData.firstName}
                  onChange={handleInputChange}
                  className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 ${
                    errors.firstName ? 'border-red-300' : ''
                  }`}
                  placeholder="John"
                />
                {errors.firstName && <p className="mt-1 text-xs text-red-600">{errors.firstName}</p>}
              </div>
              <div>
                <label htmlFor="lastName" className="block text-sm font-medium text-gray-700">
                  Last Name *
                </label>
                <input
                  id="lastName"
                  name="lastName"
                  type="text"
                  required
                  value={formData.lastName}
                  onChange={handleInputChange}
                  className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 ${
                    errors.lastName ? 'border-red-300' : ''
                  }`}
                  placeholder="Doe"
                />
                {errors.lastName && <p className="mt-1 text-xs text-red-600">{errors.lastName}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                Email Address *
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                value={formData.email}
                onChange={handleInputChange}
                className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 ${
                  errors.email ? 'border-red-300' : ''
                }`}
                placeholder="john.doe@example.com"
              />
              {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email}</p>}
            </div>

            <div>
              <label htmlFor="phone" className="block text-sm font-medium text-gray-700">
                Phone Number *
              </label>
              <input
                id="phone"
                name="phone"
                type="tel"
                required
                value={formData.phone}
                onChange={handleInputChange}
                placeholder="+1234567890"
                className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 ${
                  errors.phone ? 'border-red-300' : ''
                }`}
              />
              {errors.phone && <p className="mt-1 text-xs text-red-600">{errors.phone}</p>}
            </div>

            {userType === 'franchise' && (
              <div>
                <label htmlFor="franchiseName" className="block text-sm font-medium text-gray-700">
                  Franchise Name *
                </label>
                <input
                  id="franchiseName"
                  name="franchiseName"
                  type="text"
                  required
                  value={formData.franchiseName}
                  onChange={handleInputChange}
                  className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 ${
                    errors.franchiseName ? 'border-red-300' : ''
                  }`}
                  placeholder="ScooterRide Halifax"
                />
                {errors.franchiseName && <p className="mt-1 text-xs text-red-600">{errors.franchiseName}</p>}
              </div>
            )}

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Password *
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                value={formData.password}
                onChange={handleInputChange}
                className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 ${
                  errors.password ? 'border-red-300' : ''
                }`}
                placeholder="Enter a strong password"
              />
              {errors.password && <p className="mt-1 text-xs text-red-600">{errors.password}</p>}
              <p className="mt-1 text-xs text-gray-500">Must be at least 8 characters with uppercase, lowercase, and number</p>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">
                Confirm Password *
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                required
                value={formData.confirmPassword}
                onChange={handleInputChange}
                className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 ${
                  errors.confirmPassword ? 'border-red-300' : ''
                }`}
                placeholder="Confirm your password"
              />
              {errors.confirmPassword && <p className="mt-1 text-xs text-red-600">{errors.confirmPassword}</p>}
            </div>

            <div>
              <label htmlFor="securityQuestion" className="block text-sm font-medium text-gray-700">
                Security Question *
              </label>
              <select
                id="securityQuestion"
                name="securityQuestion"
                required
                value={formData.securityQuestion}
                onChange={handleInputChange}
                className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 ${
                  errors.securityQuestion ? 'border-red-300' : ''
                }`}
              >
                <option value="">Select a question</option>
                <option value="pet">What was the name of your first pet?</option>
                <option value="school">What elementary school did you attend?</option>
                <option value="city">In what city were you born?</option>
              </select>
              {errors.securityQuestion && <p className="mt-1 text-xs text-red-600">{errors.securityQuestion}</p>}
            </div>

            <div>
              <label htmlFor="securityAnswer" className="block text-sm font-medium text-gray-700">
                Security Answer *
              </label>
              <input
                id="securityAnswer"
                name="securityAnswer"
                type="text"
                required
                value={formData.securityAnswer}
                onChange={handleInputChange}
                className={`mt-1 block w-full px-3 py-2 border rounded-md shadow-sm focus:ring-emerald-500 focus:border-emerald-500 ${
                  errors.securityAnswer ? 'border-red-300' : ''
                }`}
                placeholder="Enter your answer"
              />
              {errors.securityAnswer && <p className="mt-1 text-xs text-red-600">{errors.securityAnswer}</p>}
              <p className="mt-1 text-xs text-gray-500">Remember this answer for login verification</p>
            </div>

            <div className="flex items-center">
              <input
                id="terms"
                name="terms"
                type="checkbox"
                required
                className="h-4 w-4 text-emerald-600 border-gray-300 rounded focus:ring-emerald-500"
              />
              <label htmlFor="terms" className="ml-2 block text-sm text-gray-900">
                I agree to the{' '}
                <a href="#" className="text-emerald-600 hover:text-emerald-500">
                  Terms and Conditions
                </a>
              </label>
            </div>

            <div className="flex space-x-4">
              <button
                type="button"
                onClick={handleReset}
                disabled={isLoading}
                className="flex-1 py-2 px-4 rounded-lg text-sm font-medium border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
              >
                Reset Form
              </button>
              <button
                type="submit"
                disabled={isLoading}
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-all ${
                  isLoading
                    ? 'bg-gray-400 text-gray-700 cursor-not-allowed'
                    : 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white hover:shadow-lg hover:from-emerald-700 hover:to-teal-700'
                }`}
              >
                {isLoading ? 'Creating Account...' : 'Create Account'}
              </button>
            </div>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-gray-600">
              Already have an account?{' '}
              <button
                onClick={() => setCurrentPage('signin')}
                className="text-emerald-600 hover:text-emerald-700 font-medium"
              >
                Sign in here
              </button>
            </p>
          </div>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => setCurrentPage('home')}
              className="text-gray-600 hover:text-gray-900 font-medium text-sm"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SignUpPage;
