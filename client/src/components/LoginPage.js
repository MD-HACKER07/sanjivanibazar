import React, { useState } from 'react';
import './LoginPage.css';

const LoginPage = ({ onBack, onLoginSuccess }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    universityId: '',
    phone: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    // Simulate API call
    setTimeout(() => {
      setLoading(false);
      
      // Validate university email
      if (!formData.email.endsWith('@sanjivani.edu.in')) {
        setError('Please use your Sanjivani University email address');
        return;
      }
      
      // For registration, check passwords match
      if (!isLogin && formData.password !== formData.confirmPassword) {
        setError('Passwords do not match');
        return;
      }
      
      // Success - simulate login
      const user = {
        name: isLogin ? 'Student User' : formData.name,
        email: formData.email,
        universityId: formData.universityId || 'S123456',
        avatar: 'https://via.placeholder.com/100x100?text=👤'
      };
      
      onLoginSuccess(user);
    }, 1500);
  };

  const handleGoogleLogin = () => {
    setLoading(true);
    setError('');
    
    // Simulate Google login
    setTimeout(() => {
      setLoading(false);
      const user = {
        name: 'Google User',
        email: 'google.user@sanjivani.edu.in',
        universityId: 'G789012',
        avatar: 'https://via.placeholder.com/100x100?text=G'
      };
      
      onLoginSuccess(user);
    }, 1500);
  };

  const toggleMode = () => {
    setIsLogin(!isLogin);
    setError('');
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-header">
          <button className="back-btn" onClick={onBack}>
            ← Back
          </button>
          <div className="logo">
            <div className="logo-icon">🏫</div>
            <h1>Sanjivani University Bazar</h1>
            <p>Your campus marketplace</p>
          </div>
        </div>

        <div className="login-card">
          <div className="login-toggle">
            <button 
              className={`toggle-btn ${isLogin ? 'active' : ''}`}
              onClick={() => setIsLogin(true)}
            >
              Login
            </button>
            <button 
              className={`toggle-btn ${!isLogin ? 'active' : ''}`}
              onClick={() => setIsLogin(false)}
            >
              Register
            </button>
          </div>

          {error && (
            <div className="error-message">
              <span>⚠️ {error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="login-form">
            {!isLogin && (
              <div className="form-group">
                <label htmlFor="name">Full Name</label>
                <input
                  type="text"
                  id="name"
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  placeholder="Enter your full name"
                  required={!isLogin}
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="email">University Email</label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder="yourname@sanjivani.edu.in"
                required
              />
            </div>

            {!isLogin && (
              <div className="form-group">
                <label htmlFor="universityId">University ID</label>
                <input
                  type="text"
                  id="universityId"
                  name="universityId"
                  value={formData.universityId}
                  onChange={handleInputChange}
                  placeholder="Enter your student/faculty ID"
                  required={!isLogin}
                />
              </div>
            )}

            {!isLogin && (
              <div className="form-group">
                <label htmlFor="phone">Phone Number</label>
                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  placeholder="Enter your phone number"
                />
              </div>
            )}

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder="Enter your password"
                required
              />
            </div>

            {!isLogin && (
              <div className="form-group">
                <label htmlFor="confirmPassword">Confirm Password</label>
                <input
                  type="password"
                  id="confirmPassword"
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleInputChange}
                  placeholder="Confirm your password"
                  required={!isLogin}
                />
              </div>
            )}

            {isLogin && (
              <div className="form-options">
                <label className="checkbox-label">
                  <input type="checkbox" /> Remember me
                </label>
                <button type="button" className="forgot-password">
                  Forgot Password?
                </button>
              </div>
            )}

            <button 
              type="submit" 
              className="submit-btn"
              disabled={loading}
            >
              {loading ? (
                <span className="loading-spinner"></span>
              ) : isLogin ? (
                'Login to Account'
              ) : (
                'Create Account'
              )}
            </button>
          </form>

          <div className="divider">
            <span>or continue with</span>
          </div>

          <button 
            className="google-btn"
            onClick={handleGoogleLogin}
            disabled={loading}
          >
            <span className="google-icon">G</span>
            Continue with Google
          </button>

          <div className="university-info">
            <p>🔒 Secure university authentication</p>
            <p>📧 Sanjivani.edu.in email verification required</p>
          </div>

          <div className="toggle-mode">
            <p>
              {isLogin 
                ? "Don't have an account? " 
                : "Already have an account? "}
              <button onClick={toggleMode} className="mode-toggle-btn">
                {isLogin ? 'Register now' : 'Login here'}
              </button>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
