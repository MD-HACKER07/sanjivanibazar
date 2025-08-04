const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  reviewer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  reviewee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  },
  order: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order'
  },
  rating: {
    type: Number,
    required: [true, 'Rating is required'],
    min: [1, 'Rating must be at least 1'],
    max: [5, 'Rating cannot exceed 5']
  },
  title: {
    type: String,
    required: [true, 'Review title is required'],
    maxlength: [100, 'Title cannot exceed 100 characters'],
    trim: true
  },
  comment: {
    type: String,
    required: [true, 'Review comment is required'],
    maxlength: [500, 'Comment cannot exceed 500 characters'],
    trim: true
  },
  reviewType: {
    type: String,
    enum: ['product', 'seller', 'buyer', 'service'],
    required: true
  },
  aspects: {
    communication: {
      type: Number,
      min: 1,
      max: 5
    },
    reliability: {
      type: Number,
      min: 1,
      max: 5
    },
    productQuality: {
      type: Number,
      min: 1,
      max: 5
    },
    delivery: {
      type: Number,
      min: 1,
      max: 5
    }
  },
  images: [{
    url: String,
    alt: String
  }],
  helpfulVotes: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    isHelpful: Boolean,
    votedAt: {
      type: Date,
      default: Date.now
    }
  }],
  isVerified: {
    type: Boolean,
    default: false
  },
  isReported: {
    type: Boolean,
    default: false
  },
  reportCount: {
    type: Number,
    default: 0
  },
  response: {
    content: String,
    respondedAt: Date,
    respondedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Indexes
reviewSchema.index({ reviewee: 1, isActive: 1 });
reviewSchema.index({ product: 1, isActive: 1 });
reviewSchema.index({ reviewer: 1 });
reviewSchema.index({ rating: 1 });
reviewSchema.index({ createdAt: -1 });

// Compound index to prevent duplicate reviews
reviewSchema.index({ reviewer: 1, reviewee: 1, product: 1, order: 1 }, { unique: true });

// Virtual for helpful votes count
reviewSchema.virtual('helpfulCount').get(function() {
  return this.helpfulVotes.filter(vote => vote.isHelpful).length;
});

// Virtual for not helpful votes count
reviewSchema.virtual('notHelpfulCount').get(function() {
  return this.helpfulVotes.filter(vote => !vote.isHelpful).length;
});

// Method to add helpful vote
reviewSchema.methods.addHelpfulVote = function(userId, isHelpful) {
  // Remove existing vote from this user
  this.helpfulVotes = this.helpfulVotes.filter(
    vote => vote.user.toString() !== userId.toString()
  );
  
  // Add new vote
  this.helpfulVotes.push({
    user: userId,
    isHelpful: isHelpful
  });
  
  return this.save();
};

// Static method to calculate average rating for a user
reviewSchema.statics.calculateUserRating = async function(userId) {
  const result = await this.aggregate([
    {
      $match: {
        reviewee: mongoose.Types.ObjectId(userId),
        isActive: true
      }
    },
    {
      $group: {
        _id: null,
        averageRating: { $avg: '$rating' },
        totalReviews: { $sum: 1 }
      }
    }
  ]);
  
  return result.length > 0 ? result[0] : { averageRating: 0, totalReviews: 0 };
};

// Static method to get reviews with pagination
reviewSchema.statics.getReviewsWithPagination = function(filters, page = 1, limit = 10) {
  const skip = (page - 1) * limit;
  
  return this.find({ ...filters, isActive: true })
    .populate('reviewer', 'name avatar rating')
    .populate('product', 'title images')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
};

module.exports = mongoose.model('Review', reviewSchema);
