const express = require('express');
const { body, validationResult } = require('express-validator');
const Review = require('../models/Review');
const Order = require('../models/Order');
const User = require('../models/User');
const Product = require('../models/Product');
const { auth, requireVerified } = require('../middleware/auth');
const router = express.Router();

// @route   POST /api/reviews
// @desc    Create a new review
// @access  Private
router.post('/', [auth, requireVerified], [
  body('revieweeId').isMongoId().withMessage('Valid reviewee ID is required'),
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('title').trim().isLength({ min: 5, max: 100 }).withMessage('Title must be between 5 and 100 characters'),
  body('comment').trim().isLength({ min: 10, max: 500 }).withMessage('Comment must be between 10 and 500 characters'),
  body('reviewType').isIn(['product', 'seller', 'buyer', 'service']).withMessage('Invalid review type'),
  body('orderId').optional().isMongoId().withMessage('Valid order ID is required'),
  body('productId').optional().isMongoId().withMessage('Valid product ID is required')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const reviewerId = req.user.userId;
    const { revieweeId, rating, title, comment, reviewType, orderId, productId, aspects, images } = req.body;

    // Check if reviewer is not the reviewee
    if (reviewerId === revieweeId) {
      return res.status(400).json({
        success: false,
        message: 'You cannot review yourself'
      });
    }

    // Verify the order exists and reviewer is involved
    if (orderId) {
      const order = await Order.findById(orderId);
      if (!order) {
        return res.status(404).json({
          success: false,
          message: 'Order not found'
        });
      }

      // Check if reviewer is buyer or seller in the order
      const isBuyer = order.buyer.toString() === reviewerId;
      const isSeller = order.seller.toString() === reviewerId;

      if (!isBuyer && !isSeller) {
        return res.status(403).json({
          success: false,
          message: 'You can only review orders you are involved in'
        });
      }

      // Check if order is completed
      if (!['delivered', 'picked-up'].includes(order.orderStatus)) {
        return res.status(400).json({
          success: false,
          message: 'You can only review completed orders'
        });
      }
    }

    // Check for duplicate review
    const existingReview = await Review.findOne({
      reviewer: reviewerId,
      reviewee: revieweeId,
      product: productId || null,
      order: orderId || null
    });

    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: 'You have already reviewed this item'
      });
    }

    // Create review
    const reviewData = {
      reviewer: reviewerId,
      reviewee: revieweeId,
      rating,
      title,
      comment,
      reviewType,
      order: orderId || null,
      product: productId || null,
      aspects: aspects || {},
      images: images || [],
      isVerified: orderId ? true : false // Reviews with orders are automatically verified
    };

    const review = new Review(reviewData);
    await review.save();

    // Update reviewee's rating
    const ratingData = await Review.calculateUserRating(revieweeId);
    await User.findByIdAndUpdate(revieweeId, {
      'rating.average': ratingData.averageRating,
      'rating.count': ratingData.totalReviews
    });

    // Update product rating if it's a product review
    if (productId) {
      const productReviews = await Review.find({
        product: productId,
        isActive: true
      });

      if (productReviews.length > 0) {
        const avgRating = productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length;
        await Product.findByIdAndUpdate(productId, {
          'rating.average': avgRating,
          'rating.count': productReviews.length
        });
      }
    }

    // Populate review for response
    await review.populate([
      { path: 'reviewer', select: 'name avatar' },
      { path: 'reviewee', select: 'name avatar' },
      { path: 'product', select: 'title images' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Review submitted successfully',
      data: review
    });

  } catch (error) {
    console.error('Create review error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while creating review'
    });
  }
});

// @route   GET /api/reviews/user/:userId
// @desc    Get reviews for a user
// @access  Public
router.get('/user/:userId', async (req, res) => {
  try {
    const { page = 1, limit = 10, type = 'received' } = req.query;

    const query = {
      isActive: true
    };

    if (type === 'received') {
      query.reviewee = req.params.userId;
    } else if (type === 'given') {
      query.reviewer = req.params.userId;
    }

    const reviews = await Review.getReviewsWithPagination(query, parseInt(page), parseInt(limit));
    const totalReviews = await Review.countDocuments(query);

    res.json({
      success: true,
      data: {
        reviews,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalReviews / limit),
          totalReviews
        }
      }
    });

  } catch (error) {
    console.error('Get user reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching reviews'
    });
  }
});

// @route   GET /api/reviews/product/:productId
// @desc    Get reviews for a product
// @access  Public
router.get('/product/:productId', async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;

    const query = {
      product: req.params.productId,
      isActive: true
    };

    const reviews = await Review.getReviewsWithPagination(query, parseInt(page), parseInt(limit));
    const totalReviews = await Review.countDocuments(query);

    res.json({
      success: true,
      data: {
        reviews,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalReviews / limit),
          totalReviews
        }
      }
    });

  } catch (error) {
    console.error('Get product reviews error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching product reviews'
    });
  }
});

// @route   POST /api/reviews/:id/helpful
// @desc    Mark review as helpful/not helpful
// @access  Private
router.post('/:id/helpful', auth, [
  body('isHelpful').isBoolean().withMessage('isHelpful must be a boolean value')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const userId = req.user.userId;
    const { isHelpful } = req.body;

    const review = await Review.findById(req.params.id);

    if (!review || !review.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    // Users cannot vote on their own reviews
    if (review.reviewer.toString() === userId) {
      return res.status(400).json({
        success: false,
        message: 'You cannot vote on your own review'
      });
    }

    await review.addHelpfulVote(userId, isHelpful);

    res.json({
      success: true,
      message: 'Vote recorded successfully',
      data: {
        helpfulCount: review.helpfulCount,
        notHelpfulCount: review.notHelpfulCount
      }
    });

  } catch (error) {
    console.error('Vote on review error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while recording vote'
    });
  }
});

// @route   POST /api/reviews/:id/response
// @desc    Respond to a review (reviewee only)
// @access  Private
router.post('/:id/response', [auth, requireVerified], [
  body('content').trim().isLength({ min: 10, max: 500 }).withMessage('Response must be between 10 and 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const userId = req.user.userId;
    const { content } = req.body;

    const review = await Review.findById(req.params.id);

    if (!review || !review.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    // Only reviewee can respond
    if (review.reviewee.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Only the reviewee can respond to this review'
      });
    }

    // Check if response already exists
    if (review.response && review.response.content) {
      return res.status(400).json({
        success: false,
        message: 'You have already responded to this review'
      });
    }

    review.response = {
      content,
      respondedAt: new Date(),
      respondedBy: userId
    };

    await review.save();

    res.json({
      success: true,
      message: 'Response added successfully',
      data: review
    });

  } catch (error) {
    console.error('Respond to review error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while adding response'
    });
  }
});

// @route   PUT /api/reviews/:id/report
// @desc    Report a review
// @access  Private
router.put('/:id/report', auth, async (req, res) => {
  try {
    const userId = req.user.userId;

    const review = await Review.findById(req.params.id);

    if (!review || !review.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Review not found'
      });
    }

    // Users cannot report their own reviews
    if (review.reviewer.toString() === userId) {
      return res.status(400).json({
        success: false,
        message: 'You cannot report your own review'
      });
    }

    review.reportCount += 1;
    review.isReported = true;

    await review.save();

    res.json({
      success: true,
      message: 'Review reported successfully'
    });

  } catch (error) {
    console.error('Report review error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while reporting review'
    });
  }
});

module.exports = router;
