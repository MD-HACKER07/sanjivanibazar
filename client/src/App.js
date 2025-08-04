import React, { useState, useEffect } from 'react';
import './App.css';
import ProductsPage from './components/ProductsPage';
import LoginPage from './components/LoginPage';

function App() {
  const [apiStatus, setApiStatus] = useState('checking...');
  const [showProducts, setShowProducts] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

  useEffect(() => {
    const checkApiStatus = async () => {
      try {
        const response = await fetch('http://localhost:5000/api/health');
        const data = await response.json();
        setApiStatus(data.status);
      } catch (error) {
        setApiStatus('offline');
      }
    };

    checkApiStatus();
  }, []);

  const handleLoginClick = () => {
    setShowLogin(true);
    setShowProducts(false);
  };

  const handleBackToHome = () => {
    setShowLogin(false);
    setShowProducts(false);
  };

  const handleLoginSuccess = (user) => {
    setCurrentUser(user);
    setShowLogin(false);
    alert(`Welcome, ${user.name}! You've successfully logged in.`);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    alert('You have been logged out successfully.');
  };

  const renderHeader = () => (
    <header className="app-header">
      <div className="header-content">
        <h1>🏫 Sanjivani University Bazar</h1>
        <nav className="header-nav">
          <button 
            className="nav-btn"
            onClick={() => setShowProducts(false)}
          >
            Home
          </button>
          <button 
            className="nav-btn"
            onClick={() => setShowProducts(true)}
          >
            Products
          </button>
          <button className="nav-btn">Sell</button>
          <button className="nav-btn">Chat</button>
          {currentUser ? (
            <div className="user-menu">
              <span className="user-name">{currentUser.name}</span>
              <button className="nav-btn" onClick={handleLogout}>
                Logout
              </button>
            </div>
          ) : (
            <button 
              className="nav-btn login-btn"
              onClick={handleLoginClick}
            >
              Login
            </button>
          )}
        </nav>
      </div>
    </header>
  );

  const renderHero = () => (
    <section className="hero">
      <div className="hero-content">
        <h2>Welcome to Your Campus Marketplace</h2>
        <p>Buy, sell, rent, and exchange items within the Sanjivani University community</p>
        <div className="hero-buttons">
          <button 
            className="cta-button primary"
            onClick={() => setShowProducts(true)}
          >
            Browse Products
          </button>
          <button className="cta-button secondary">Sell Items</button>
          <button className="cta-button secondary">Find Rentals</button>
        </div>
      </div>
    </section>
  );

  const renderFeatures = () => (
    <section className="features">
      <div className="feature">
        <div className="feature-icon">🛒</div>
        <h3>Easy Buying & Selling</h3>
        <p>List your items in minutes and connect with buyers on campus</p>
      </div>
      <div className="feature">
        <div className="feature-icon">💬</div>
        <h3>Real-time Chat</h3>
        <p>Communicate instantly with buyers and sellers</p>
      </div>
      <div className="feature">
        <div className="feature-icon">🔒</div>
        <h3>Secure Transactions</h3>
        <p>Verified university community for safe trading</p>
      </div>
    </section>
  );

  const renderApiStatus = () => (
    <div className="api-status">
      <span className={`status-indicator ${apiStatus === 'online' ? 'online' : 'offline'}`}></span>
      <span>API Status: <strong>{apiStatus}</strong></span>
    </div>
  );

  const renderFooter = () => (
    <footer className="app-footer">
      <p> 2023 Sanjivani University Bazar | Connecting the campus community</p>
      {renderApiStatus()}
    </footer>
  );

  return (
    <div className="App">
      {renderHeader()}
      
      <main className="app-main">
        {showLogin ? (
          <LoginPage 
            onBack={handleBackToHome}
            onLoginSuccess={handleLoginSuccess}
          />
        ) : showProducts ? (
          <ProductsPage onBack={() => setShowProducts(false)} />
        ) : (
          <>
            {renderHero()}
            {renderFeatures()}
          </>
        )}
      </main>
      
      {renderFooter()}
    </div>
  );
}

export default App;
