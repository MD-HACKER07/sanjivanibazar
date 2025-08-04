import React from 'react';
import './ProductCard.css';

const ProductCard = ({ product, onViewProduct, onAddToCart }) => {
  const formatPrice = (price) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR'
    }).format(price);
  };

  const getConditionColor = (condition) => {
    const colors = {
      'new': '#4caf50',
      'like-new': '#8bc34a',
      'good': '#ff9800',
      'fair': '#ff5722',
      'poor': '#f44336'
    };
    return colors[condition] || '#666';
  };

  return (
    <div className="product-card">
      <div className="product-image">
        {product.images && product.images.length > 0 ? (
          <img 
            src={`http://localhost:5000${product.images[0].url}`} 
            alt={product.title}
            onError={(e) => {
              e.target.src = 'https://via.placeholder.com/300x200?text=No+Image';
            }}
          />
        ) : (
          <div className="no-image">
            <span>📦</span>
            <p>No Image</p>
          </div>
        )}
        <div className="product-badges">
          <span 
            className="condition-badge"
            style={{ backgroundColor: getConditionColor(product.condition) }}
          >
            {product.condition}
          </span>
          {product.listingType === 'free' && (
            <span className="free-badge">FREE</span>
          )}
        </div>
      </div>
      
      <div className="product-info">
        <h3 className="product-title">{product.title}</h3>
        <p className="product-description">
          {product.description.length > 100 
            ? `${product.description.substring(0, 100)}...` 
            : product.description
          }
        </p>
        
        <div className="product-meta">
          <span className="category">📂 {product.category}</span>
          <span className="location">📍 {product.location?.building || 'Campus'}</span>
        </div>
        
        <div className="product-price">
          {product.listingType === 'free' ? (
            <span className="price free">FREE</span>
          ) : (
            <>
              <span className="price">{formatPrice(product.price)}</span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="original-price">{formatPrice(product.originalPrice)}</span>
              )}
            </>
          )}
          <span className="listing-type">{product.listingType}</span>
        </div>
        
        <div className="product-seller">
          <span>👤 {product.seller?.name || 'Anonymous'}</span>
          {product.seller?.rating?.average > 0 && (
            <span className="rating">
              ⭐ {product.seller.rating.average.toFixed(1)}
            </span>
          )}
        </div>
        
        <div className="product-actions">
          <button 
            className="btn-view"
            onClick={() => onViewProduct(product)}
          >
            View Details
          </button>
          {product.listingType === 'sell' && (
            <button 
              className="btn-cart"
              onClick={() => onAddToCart(product)}
            >
              Add to Cart
            </button>
          )}
          {product.listingType === 'rent' && (
            <button 
              className="btn-rent"
              onClick={() => onViewProduct(product)}
            >
              Rent Now
            </button>
          )}
          {product.listingType === 'exchange' && (
            <button 
              className="btn-exchange"
              onClick={() => onViewProduct(product)}
            >
              Exchange
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductCard;
