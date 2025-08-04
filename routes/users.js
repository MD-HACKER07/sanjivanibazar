const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Review = require('../models/Review');
const { auth, authorize } = require('../middleware/auth');
const router = express.Router();

// @route   GET /api/users/profile/:userId
// @desc    Get user public profile
// @access  Public
router.get('/profile/:userId', async (req, res) => {
  try {
    const user = await User.findById(req.params.userId)
      .select('-password -email -phone -verificationToken -resetPasswordToken -resetPasswordExpire')
      .populate('reviews');

    if (!user || !user.isActive) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get user's active products count
    const activeProductsCount = await Product.countDocuments({
      seller: user._id,
      isActive: true,
      availability: 'available'
    });

    // Get user's recent reviews
    const recentReviews = await Review.find({
      reviewee: user._id,
      isActive: true
    })
    .populate('reviewer', 'name avatar')
    .populate('product', 'title images')
    .sort({ createdAt: -1 })
    .limit(5);

    // Calculate response time (mock data for now)
    const responseTime = '< 1 hour';

    res.json({
      success: true,
      data: {
        user: user.getPublicProfile(),
        stats: {
          activeProductsCount,
          totalReviews: user.rating.count,
          averageRating: user.rating.average,
          responseTime,
          memberSince: user.createdAt
        },
        recentReviews
      }
    });

  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching user profile'
    });
  }
});

// @route   GET /api/users/dashboard
// @desc    Get user dashboard data
// @access  Private
router.get('/dashboard', auth, async (req, res) => {
  try {
    const userId = req.user.userId;

    // Get user's products
    const products = await Product.find({
      seller: userId,
      isActive: true
    }).sort({ createdAt: -1 }).limit(5);

    // Get user's orders as buyer
    const buyerOrders = await Order.find({
      buyer: userId
    })
    .populate('product', 'title images price')
    .populate('seller', 'name avatar')
    .sort({ createdAt: -1 })
    .limit(5);

    // Get user's orders as seller
    const sellerOrders = await Order.find({
      seller: userId
    })
    .populate('product', 'title images price')
    .populate('buyer', 'name avatar')
    .sort({ createdAt: -1 })
    .limit(5);

    // Get recent reviews received
    const recentReviews = await Review.find({
      reviewee: userId,
      isActive: true
    })
    .populate('reviewer', 'name avatar')
    .sort({ createdAt: -1 })
    .limit(3);

    // Calculate stats
    const stats = {
      totalProducts: await Product.countDocuments({ seller: userId, isActive: true }),
      activeProducts: await Product.countDocuments({ 
        seller: userId, 
        isActive: true, 
        availability: 'available' 
      }),
      totalSales: await Order.countDocuments({ 
        seller: userId, 
        orderStatus: { $in: ['delivered', 'picked-up'] } 
      }),
      totalPurchases: await Order.countDocuments({ 
        buyer: userId, 
        orderStatus: { $in: ['delivered', 'picked-up'] } 
      }),
      pendingOrders: await Order.countDocuments({
        $or: [
          { seller: userId, orderStatus: { $in: ['placed', 'confirmed', 'ready'] } },
          { buyer: userId, orderStatus: { $in: ['placed', 'confirmed', 'ready'] } }
        ]
      })
    };

    res.json({
      success: true,
      data: {
        stats,
        recentProducts: products,
        buyerOrders,
        sellerOrders,
        recentReviews
      }
    });

  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching dashboard data'
    });
  }
});

// @route   GET /api/users/search
// @desc    Search users (for admin/moderation)
// @access  Private (Admin only)
router.get('/search', [auth, authorize('admin')], async (req, res) => {
  try {
    const { query, role, page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const searchFilters = {
      isActive: true
    };

    if (query) {
      searchFilters.$or = [
        { name: { $regex: query, $options: 'i' } },
        { email: { $regex: query, $options: 'i' } },
        { studentId: { $regex: query, $options: 'i' } }
      ];
    }

    if (role) {
      searchFilters.role = role;
    }

    const users = await User.find(searchFilters)
      .select('-password -verificationToken -resetPasswordToken -resetPasswordExpire')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const totalUsers = await User.countDocuments(searchFilters);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalUsers / limit),
          totalUsers
        }
      }
    });

  } catch (error) {
    console.error('Search users error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while searching users'
    });
  }
});

// @route   PUT /api/users/:userId/verify
// @desc    Verify/unverify user (Admin only)
// @access  Private (Admin only)
router.put('/:userId/verify', [auth, authorize('admin')], async (req, res) => {
  try {
    const { isVerified } = req.body;
    
    const user = await User.findById(req.params.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    user.isVerified = isVerified;
    await user.save();

    res.json({
      success: true,
      message: `User ${isVerified ? 'verified' : 'unverified'} successfully`,
      data: user.getPublicProfile()
    });

  } catch (error) {
    console.error('Verify user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating user verification'
    });
  }
});

// @route   PUT /api/users/:userId/status
// @desc    Activate/deactivate user (Admin only)
// @access  Private (Admin only)
router.put('/:userId/status', [auth, authorize('admin')], async (req, res) => {
  try {
    const { isActive } = req.body;
    
    const user = await User.findById(req.params.userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    user.isActive = isActive;
    await user.save();

    // If deactivating, also deactivate their products
    if (!isActive) {
      await Product.updateMany(
        { seller: user._id },
        { isActive: false }
      );
    }

    res.json({
      success: true,
      message: `User ${isActive ? 'activated' : 'deactivated'} successfully`,
      data: user.getPublicProfile()
    });

  } catch (error) {
    console.error('Update user status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating user status'
    });
  }
});

module.exports = router;
