const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Product title is required'],
    trim: true,
    maxlength: [100, 'Title cannot exceed 100 characters']
  },
  description: {
    type: String,
    required: [true, 'Product description is required'],
    maxlength: [2000, 'Description cannot exceed 2000 characters']
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: [
      'books',
      'electronics',
      'college-merchandise',
      'food-items',
      'project-components',
      'event-tickets',
      'stationery',
      'clothing',
      'sports-equipment',
      'furniture',
      'vehicles',
      'services',
      'other'
    ]
  },
  subcategory: {
    type: String,
    trim: true
  },
  price: {
    type: Number,
    required: [true, 'Price is required'],
    min: [0, 'Price cannot be negative']
  },
  originalPrice: {
    type: Number,
    min: [0, 'Original price cannot be negative']
  },
  currency: {
    type: String,
    default: 'INR'
  },
  condition: {
    type: String,
    required: [true, 'Product condition is required'],
    enum: ['new', 'like-new', 'good', 'fair', 'poor']
  },
  availability: {
    type: String,
    required: [true, 'Availability status is required'],
    enum: ['available', 'sold', 'reserved', 'rented', 'exchanged'],
    default: 'available'
  },
  listingType: {
    type: String,
    required: [true, 'Listing type is required'],
    enum: ['sell', 'rent', 'exchange', 'free'],
    default: 'sell'
  },
  images: [{
    url: {
      type: String,
      required: true
    },
    alt: String,
    isPrimary: {
      type: Boolean,
      default: false
    }
  }],
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  location: {
    building: String,
    room: String,
    landmark: String,
    pickupPreference: {
      type: String,
      enum: ['pickup-only', 'delivery-available', 'both'],
      default: 'pickup-only'
    }
  },
  specifications: {
    brand: String,
    model: String,
    year: Number,
    color: String,
    size: String,
    weight: String,
    dimensions: String,
    isbn: String, // for books
    author: String, // for books
    edition: String, // for books
    subject: String, // for academic items
    customFields: [{
      key: String,
      value: String
    }]
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }],
  views: {
    type: Number,
    default: 0
  },
  likes: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  reviews: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Review'
  }],
  rating: {
    average: {
      type: Number,
      default: 0,
      min: 0,
      max: 5
    },
    count: {
      type: Number,
      default: 0
    }
  },
  isPromoted: {
    type: Boolean,
    default: false
  },
  promotedUntil: Date,
  isReported: {
    type: Boolean,
    default: false
  },
  reportCount: {
    type: Number,
    default: 0
  },
  isActive: {
    type: Boolean,
    default: true
  },
  expiresAt: {
    type: Date,
    default: function() {
      return new Date(Date.now() + 90 * 24 * 60 * 60 * 1000); // 90 days from now
    }
  },
  renewalCount: {
    type: Number,
    default: 0
  },
  maxRenewals: {
    type: Number,
    default: 3
  }
}, {
  timestamps: true
});

// Indexes for better query performance
productSchema.index({ category: 1, availability: 1 });
productSchema.index({ seller: 1, isActive: 1 });
productSchema.index({ title: 'text', description: 'text', tags: 'text' });
productSchema.index({ price: 1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ expiresAt: 1 });
productSchema.index({ 'location.building': 1 });

// Virtual for days remaining
productSchema.virtual('daysRemaining').get(function() {
  if (!this.expiresAt) return 0;
  const now = new Date();
  const diffTime = this.expiresAt - now;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for discount percentage
productSchema.virtual('discountPercentage').get(function() {
  if (!this.originalPrice || this.originalPrice <= this.price) return 0;
  return Math.round(((this.originalPrice - this.price) / this.originalPrice) * 100);
});

// Method to increment views
productSchema.methods.incrementViews = function() {
  this.views += 1;
  return this.save();
};

// Method to check if product can be renewed
productSchema.methods.canRenew = function() {
  return this.renewalCount < this.maxRenewals;
};

// Static method to find products by category
productSchema.statics.findByCategory = function(category, filters = {}) {
  return this.find({
    category,
    isActive: true,
    availability: 'available',
    expiresAt: { $gt: new Date() },
    ...filters
  });
};

// Static method for search
productSchema.statics.searchProducts = function(query, filters = {}) {
  const searchQuery = {
    $text: { $search: query },
    isActive: true,
    availability: 'available',
    expiresAt: { $gt: new Date() },
    ...filters
  };
  
  return this.find(searchQuery, { score: { $meta: 'textScore' } })
    .sort({ score: { $meta: 'textScore' } });
};

module.exports = mongoose.model('Product', productSchema);
