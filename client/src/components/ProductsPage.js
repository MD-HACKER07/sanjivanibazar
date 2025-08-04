import React, { useState, useEffect } from 'react';
import ProductCard from './ProductCard';
import './ProductsPage.css';

const ProductsPage = ({ onBack }) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState({
    category: '',
    condition: '',
    listingType: '',
    search: '',
    minPrice: '',
    maxPrice: ''
  });

  // Sample products data (since we don't have MongoDB running)
  const sampleProducts = [
    {
      _id: '1',
      title: 'Engineering Mathematics Textbook',
      description: 'Complete set of Engineering Mathematics books for all semesters. Excellent condition with minimal highlighting.',
      category: 'books',
      condition: 'good',
      listingType: 'sell',
      price: 800,
      originalPrice: 1200,
      images: [],
      seller: { name: 'Rahul Sharma', rating: { average: 4.5 } },
      location: { building: 'Academic Block A' },
      views: 45,
      createdAt: new Date()
    },
    {
      _id: '2',
      title: 'Gaming Laptop - Dell Inspiron',
      description: 'High-performance gaming laptop perfect for coding and gaming. Intel i7, 16GB RAM, GTX 1650.',
      category: 'electronics',
      condition: 'like-new',
      listingType: 'sell',
      price: 45000,
      originalPrice: 55000,
      images: [],
      seller: { name: 'Priya Patel', rating: { average: 4.8 } },
      location: { building: 'Hostel Block B' },
      views: 128,
      createdAt: new Date()
    },
    {
      _id: '3',
      title: 'College Hoodie - Computer Science',
      description: 'Official Sanjivani University Computer Science department hoodie. Size L, barely used.',
      category: 'college-merchandise',
      condition: 'new',
      listingType: 'sell',
      price: 600,
      images: [],
      seller: { name: 'Amit Kumar', rating: { average: 4.2 } },
      location: { building: 'Main Campus' },
      views: 32,
      createdAt: new Date()
    },
    {
      _id: '4',
      title: 'Arduino Uno Kit',
      description: 'Complete Arduino starter kit with sensors, breadboard, and components. Perfect for projects.',
      category: 'project-components',
      condition: 'good',
      listingType: 'rent',
      price: 200,
      images: [],
      seller: { name: 'Sneha Joshi', rating: { average: 4.6 } },
      location: { building: 'Electronics Lab' },
      views: 67,
      createdAt: new Date()
    },
    {
      _id: '5',
      title: 'Free Study Notes - Data Structures',
      description: 'Comprehensive handwritten notes for Data Structures and Algorithms. Free for juniors!',
      category: 'books',
      condition: 'good',
      listingType: 'free',
      price: 0,
      images: [],
      seller: { name: 'Vikash Singh', rating: { average: 4.9 } },
      location: { building: 'Library' },
      views: 89,
      createdAt: new Date()
    },
    {
      _id: '6',
      title: 'Homemade Tiffin Service',
      description: 'Healthy, home-cooked meals delivered to your hostel. Vegetarian options available.',
      category: 'food-items',
      condition: 'new',
      listingType: 'sell',
      price: 80,
      images: [],
      seller: { name: 'Sunita Devi', rating: { average: 4.7 } },
      location: { building: 'Near Hostel' },
      views: 156,
      createdAt: new Date()
    }
  ];

  useEffect(() => {
    // Simulate API call
    setTimeout(() => {
      setProducts(sampleProducts);
      setLoading(false);
    }, 1000);
  }, []);

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const filteredProducts = products.filter(product => {
    if (filters.category && product.category !== filters.category) return false;
    if (filters.condition && product.condition !== filters.condition) return false;
    if (filters.listingType && product.listingType !== filters.listingType) return false;
    if (filters.search && !product.title.toLowerCase().includes(filters.search.toLowerCase()) && 
        !product.description.toLowerCase().includes(filters.search.toLowerCase())) return false;
    if (filters.minPrice && product.price < parseFloat(filters.minPrice)) return false;
    if (filters.maxPrice && product.price > parseFloat(filters.maxPrice)) return false;
    return true;
  });

  const handleViewProduct = (product) => {
    alert(`Viewing product: ${product.title}\n\nThis would open a detailed product page with:\n- Full description\n- All images\n- Seller contact info\n- Chat option\n- Purchase/rent options`);
  };

  const handleAddToCart = (product) => {
    alert(`Added to cart: ${product.title}\n\nThis would:\n- Add item to shopping cart\n- Show cart notification\n- Allow proceeding to checkout`);
  };

  if (loading) {
    return (
      <div className="products-page">
        <div className="loading">
          <div className="spinner"></div>
          <p>Loading amazing products from Sanjivani University community...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="products-page">
        <div className="error">
          <h3>Oops! Something went wrong</h3>
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>Try Again</button>
        </div>
      </div>
    );
  }

  return (
    <div className="products-page">
      <div className="products-header">
        <div className="header-actions">
          <button className="back-btn" onClick={onBack}>
            ← Back to Home
          </button>
          <h1>🛍️ Sanjivani University Marketplace</h1>
          <button className="sell-btn">
            + Sell Your Item
          </button>
        </div>
      </div>

      <div className="products-container">
        {/* Filters Sidebar */}
        <div className="filters-sidebar">
          <h3>🔍 Filters</h3>
          
          <div className="filter-group">
            <label>Search</label>
            <input
              type="text"
              placeholder="Search products..."
              value={filters.search}
              onChange={(e) => handleFilterChange('search', e.target.value)}
            />
          </div>

          <div className="filter-group">
            <label>Category</label>
            <select
              value={filters.category}
              onChange={(e) => handleFilterChange('category', e.target.value)}
            >
              <option value="">All Categories</option>
              <option value="books">📚 Books & Academic</option>
              <option value="electronics">💻 Electronics</option>
              <option value="college-merchandise">🎓 College Merchandise</option>
              <option value="food-items">🍕 Food Items</option>
              <option value="project-components">🔧 Project Components</option>
              <option value="stationery">✏️ Stationery</option>
            </select>
          </div>

          <div className="filter-group">
            <label>Condition</label>
            <select
              value={filters.condition}
              onChange={(e) => handleFilterChange('condition', e.target.value)}
            >
              <option value="">Any Condition</option>
              <option value="new">New</option>
              <option value="like-new">Like New</option>
              <option value="good">Good</option>
              <option value="fair">Fair</option>
              <option value="poor">Poor</option>
            </select>
          </div>

          <div className="filter-group">
            <label>Type</label>
            <select
              value={filters.listingType}
              onChange={(e) => handleFilterChange('listingType', e.target.value)}
            >
              <option value="">All Types</option>
              <option value="sell">For Sale</option>
              <option value="rent">For Rent</option>
              <option value="exchange">Exchange</option>
              <option value="free">Free</option>
            </select>
          </div>

          <div className="filter-group">
            <label>Price Range</label>
            <div className="price-inputs">
              <input
                type="number"
                placeholder="Min ₹"
                value={filters.minPrice}
                onChange={(e) => handleFilterChange('minPrice', e.target.value)}
              />
              <input
                type="number"
                placeholder="Max ₹"
                value={filters.maxPrice}
                onChange={(e) => handleFilterChange('maxPrice', e.target.value)}
              />
            </div>
          </div>

          <button 
            className="clear-filters"
            onClick={() => setFilters({
              category: '',
              condition: '',
              listingType: '',
              search: '',
              minPrice: '',
              maxPrice: ''
            })}
          >
            Clear All Filters
          </button>
        </div>

        {/* Products Grid */}
        <div className="products-content">
          <div className="products-info">
            <p>{filteredProducts.length} products found</p>
            <div className="sort-options">
              <select>
                <option>Sort by: Latest</option>
                <option>Price: Low to High</option>
                <option>Price: High to Low</option>
                <option>Most Popular</option>
              </select>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="no-products">
              <div className="no-products-icon">🔍</div>
              <h3>No products found</h3>
              <p>Try adjusting your filters or search terms</p>
            </div>
          ) : (
            <div className="products-grid">
              {filteredProducts.map(product => (
                <ProductCard
                  key={product._id}
                  product={product}
                  onViewProduct={handleViewProduct}
                  onAddToCart={handleAddToCart}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductsPage;
