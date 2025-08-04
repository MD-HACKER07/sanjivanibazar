const express = require('express');
const multer = require('multer');
const path = require('path');
const { body, validationResult, query } = require('express-validator');
const Product = require('../models/Product');
const User = require('../models/User');
const { auth, requireVerified } = require('../middleware/auth');
const router = express.Router();

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/products/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'product-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const fileFilter = (req, file, cb) => {
  // Allow only image files
  if (file.mimetype.startsWith('image/')) {
    cb(null, true);
  } else {
    cb(new Error('Only image files are allowed'), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

// @route   GET /api/products
// @desc    Get all products with filters and pagination
// @access  Public
router.get('/', [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50'),
  query('category').optional().isIn([
    'books', 'electronics', 'college-merchandise', 'food-items', 
    'project-components', 'event-tickets', 'stationery', 'clothing',
    'sports-equipment', 'furniture', 'vehicles', 'services', 'other'
  ]).withMessage('Invalid category'),
  query('condition').optional().isIn(['new', 'like-new', 'good', 'fair', 'poor']).withMessage('Invalid condition'),
  query('listingType').optional().isIn(['sell', 'rent', 'exchange', 'free']).withMessage('Invalid listing type'),
  query('minPrice').optional().isFloat({ min: 0 }).withMessage('Minimum price must be non-negative'),
  query('maxPrice').optional().isFloat({ min: 0 }).withMessage('Maximum price must be non-negative'),
  query('search').optional().isLength({ min: 1, max: 100 }).withMessage('Search query must be between 1 and 100 characters')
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

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 12;
    const skip = (page - 1) * limit;

    // Build filter object
    const filters = {
      isActive: true,
      availability: 'available',
      expiresAt: { $gt: new Date() }
    };

    // Add category filter
    if (req.query.category) {
      filters.category = req.query.category;
    }

    // Add condition filter
    if (req.query.condition) {
      filters.condition = req.query.condition;
    }

    // Add listing type filter
    if (req.query.listingType) {
      filters.listingType = req.query.listingType;
    }

    // Add price range filter
    if (req.query.minPrice || req.query.maxPrice) {
      filters.price = {};
      if (req.query.minPrice) {
        filters.price.$gte = parseFloat(req.query.minPrice);
      }
      if (req.query.maxPrice) {
        filters.price.$lte = parseFloat(req.query.maxPrice);
      }
    }

    // Add location filter
    if (req.query.building) {
      filters['location.building'] = new RegExp(req.query.building, 'i');
    }

    let query;

    // Handle search
    if (req.query.search) {
      query = Product.searchProducts(req.query.search, filters);
    } else {
      query = Product.find(filters);
    }

    // Add sorting
    const sortBy = req.query.sortBy || 'createdAt';
    const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
    const sortObj = {};
    sortObj[sortBy] = sortOrder;

    const products = await query
      .populate('seller', 'name rating avatar')
      .sort(sortObj)
      .skip(skip)
      .limit(limit);

    // Get total count for pagination
    const totalProducts = await Product.countDocuments(filters);
    const totalPages = Math.ceil(totalProducts / limit);

    res.json({
      success: true,
      data: {
        products,
        pagination: {
          currentPage: page,
          totalPages,
          totalProducts,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1
        }
      }
    });

  } catch (error) {
    console.error('Get products error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching products'
    });
  }
});

// @route   GET /api/products/:id
// @desc    Get single product by ID
// @access  Public
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.findById(req.params.id)
      .populate('seller', 'name rating avatar phone email address preferences')
      .populate({
        path: 'reviews',
        populate: {
          path: 'reviewer',
          select: 'name avatar'
        }
      });

    if (!product || !product.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Increment views (don't await to avoid slowing response)
    product.incrementViews().catch(err => console.error('Error incrementing views:', err));

    res.json({
      success: true,
      data: product
    });

  } catch (error) {
    console.error('Get product error:', error);
    if (error.name === 'CastError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Server error while fetching product'
    });
  }
});

// @route   POST /api/products
// @desc    Create a new product listing
// @access  Private (Verified users only)
router.post('/', [auth, requireVerified], upload.array('images', 5), [
  body('title')
    .trim()
    .isLength({ min: 5, max: 100 })
    .withMessage('Title must be between 5 and 100 characters'),
  body('description')
    .trim()
    .isLength({ min: 20, max: 2000 })
    .withMessage('Description must be between 20 and 2000 characters'),
  body('category')
    .isIn([
      'books', 'electronics', 'college-merchandise', 'food-items',
      'project-components', 'event-tickets', 'stationery', 'clothing',
      'sports-equipment', 'furniture', 'vehicles', 'services', 'other'
    ])
    .withMessage('Invalid category'),
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Price must be a non-negative number'),
  body('condition')
    .isIn(['new', 'like-new', 'good', 'fair', 'poor'])
    .withMessage('Invalid condition'),
  body('listingType')
    .isIn(['sell', 'rent', 'exchange', 'free'])
    .withMessage('Invalid listing type')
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

    // Process uploaded images
    const images = req.files ? req.files.map((file, index) => ({
      url: `/uploads/products/${file.filename}`,
      alt: `${req.body.title} - Image ${index + 1}`,
      isPrimary: index === 0
    })) : [];

    if (images.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one product image is required'
      });
    }

    // Create product object
    const productData = {
      ...req.body,
      seller: req.user.userId,
      images,
      tags: req.body.tags ? req.body.tags.split(',').map(tag => tag.trim().toLowerCase()) : []
    };

    // Add specifications if provided
    if (req.body.specifications) {
      productData.specifications = JSON.parse(req.body.specifications);
    }

    // Add location if provided
    if (req.body.location) {
      productData.location = JSON.parse(req.body.location);
    }

    const product = new Product(productData);
    await product.save();

    // Populate seller info for response
    await product.populate('seller', 'name rating avatar');

    res.status(201).json({
      success: true,
      message: 'Product listed successfully',
      data: product
    });

  } catch (error) {
    console.error('Create product error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while creating product listing'
    });
  }
});

// @route   PUT /api/products/:id
// @desc    Update product listing
// @access  Private (Product owner only)
router.put('/:id', [auth, requireVerified], upload.array('newImages', 5), async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Check if user owns the product
    if (product.seller.toString() !== req.user.userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to update this product'
      });
    }

    // Update allowed fields
    const allowedUpdates = [
      'title', 'description', 'price', 'originalPrice', 'condition',
      'availability', 'location', 'specifications', 'tags'
    ];

    allowedUpdates.forEach(field => {
      if (req.body[field] !== undefined) {
        if (field === 'tags' && typeof req.body[field] === 'string') {
          product[field] = req.body[field].split(',').map(tag => tag.trim().toLowerCase());
        } else if (field === 'specifications' || field === 'location') {
          product[field] = JSON.parse(req.body[field]);
        } else {
          product[field] = req.body[field];
        }
      }
    });

    // Handle new images
    if (req.files && req.files.length > 0) {
      const newImages = req.files.map((file, index) => ({
        url: `/uploads/products/${file.filename}`,
        alt: `${product.title} - Image ${product.images.length + index + 1}`,
        isPrimary: product.images.length === 0 && index === 0
      }));
      product.images.push(...newImages);
    }

    await product.save();

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: product
    });

  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating product'
    });
  }
});

// @route   DELETE /api/products/:id
// @desc    Delete product listing
// @access  Private (Product owner only)
router.delete('/:id', [auth, requireVerified], async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Check if user owns the product
    if (product.seller.toString() !== req.user.userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this product'
      });
    }

    // Soft delete - mark as inactive
    product.isActive = false;
    await product.save();

    res.json({
      success: true,
      message: 'Product listing deleted successfully'
    });

  } catch (error) {
    console.error('Delete product error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting product'
    });
  }
});

// @route   POST /api/products/:id/like
// @desc    Like/Unlike a product
// @access  Private
router.post('/:id/like', auth, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product || !product.isActive) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    const userId = req.user.userId;
    const existingLikeIndex = product.likes.findIndex(
      like => like.user.toString() === userId.toString()
    );

    if (existingLikeIndex > -1) {
      // Unlike - remove the like
      product.likes.splice(existingLikeIndex, 1);
    } else {
      // Like - add the like
      product.likes.push({ user: userId });
    }

    await product.save();

    res.json({
      success: true,
      message: existingLikeIndex > -1 ? 'Product unliked' : 'Product liked',
      likesCount: product.likes.length,
      isLiked: existingLikeIndex === -1
    });

  } catch (error) {
    console.error('Like product error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while processing like'
    });
  }
});

// @route   GET /api/products/user/:userId
// @desc    Get products by user
// @access  Public
router.get('/user/:userId', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 12;
    const skip = (page - 1) * limit;

    const products = await Product.find({
      seller: req.params.userId,
      isActive: true
    })
    .populate('seller', 'name rating avatar')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

    const totalProducts = await Product.countDocuments({
      seller: req.params.userId,
      isActive: true
    });

    res.json({
      success: true,
      data: {
        products,
        pagination: {
          currentPage: page,
          totalPages: Math.ceil(totalProducts / limit),
          totalProducts
        }
      }
    });

  } catch (error) {
    console.error('Get user products error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching user products'
    });
  }
});

module.exports = router;
