const express = require('express');
const { body, validationResult } = require('express-validator');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Chat = require('../models/Chat');
const { auth, requireVerified } = require('../middleware/auth');
const router = express.Router();

// @route   POST /api/orders
// @desc    Create a new order
// @access  Private
router.post('/', [auth, requireVerified], [
  body('productId').isMongoId().withMessage('Valid product ID is required'),
  body('quantity').isInt({ min: 1 }).withMessage('Quantity must be at least 1'),
  body('paymentMethod').isIn(['cod', 'upi', 'card', 'wallet', 'free']).withMessage('Invalid payment method'),
  body('deliveryMethod').isIn(['pickup', 'delivery', 'meetup']).withMessage('Invalid delivery method')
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

    const { productId, quantity, paymentMethod, deliveryMethod, deliveryAddress, meetupLocation } = req.body;
    const buyerId = req.user.userId;

    // Get product details
    const product = await Product.findById(productId).populate('seller');
    if (!product || !product.isActive || product.availability !== 'available') {
      return res.status(400).json({
        success: false,
        message: 'Product is not available for purchase'
      });
    }

    // Check if buyer is not the seller
    if (product.seller._id.toString() === buyerId.toString()) {
      return res.status(400).json({
        success: false,
        message: 'You cannot buy your own product'
      });
    }

    // Calculate total amount
    const totalAmount = product.price * quantity;

    // Create order
    const orderData = {
      buyer: buyerId,
      seller: product.seller._id,
      product: productId,
      quantity,
      price: product.price,
      totalAmount,
      paymentMethod,
      deliveryMethod
    };

    if (deliveryMethod === 'delivery' && deliveryAddress) {
      orderData.deliveryAddress = deliveryAddress;
    }

    if (deliveryMethod === 'meetup' && meetupLocation) {
      orderData.meetupLocation = meetupLocation;
    }

    const order = new Order(orderData);
    
    // Add initial timeline entry
    order.timeline.push({
      status: 'placed',
      note: 'Order placed successfully',
      updatedBy: buyerId
    });

    await order.save();

    // Update product availability if it's a one-time purchase
    if (product.listingType === 'sell') {
      product.availability = 'reserved';
      await product.save();
    }

    // Create or find chat between buyer and seller
    const chat = await Chat.findOrCreateChat([buyerId, product.seller._id], productId, order._id);
    order.chat = chat._id;
    await order.save();

    // Add system message to chat
    await chat.addMessage(
      buyerId,
      `Order placed for ${product.title} - ₹${totalAmount}`,
      'system'
    );

    // Populate order for response
    await order.populate([
      { path: 'product', select: 'title images price' },
      { path: 'seller', select: 'name avatar phone' },
      { path: 'buyer', select: 'name avatar phone' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Order placed successfully',
      data: order
    });

  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while creating order'
    });
  }
});

// @route   GET /api/orders
// @desc    Get user's orders (as buyer and seller)
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { type = 'all', status, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    let query = {};
    
    // Filter by user type
    if (type === 'buyer') {
      query.buyer = userId;
    } else if (type === 'seller') {
      query.seller = userId;
    } else {
      query.$or = [{ buyer: userId }, { seller: userId }];
    }

    // Filter by status
    if (status) {
      query.orderStatus = status;
    }

    const orders = await Order.find(query)
      .populate('product', 'title images price category')
      .populate('buyer', 'name avatar phone')
      .populate('seller', 'name avatar phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const totalOrders = await Order.countDocuments(query);

    res.json({
      success: true,
      data: {
        orders,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalOrders / limit),
          totalOrders
        }
      }
    });

  } catch (error) {
    console.error('Get orders error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching orders'
    });
  }
});

// @route   GET /api/orders/:id
// @desc    Get single order details
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('product', 'title images price category seller')
      .populate('buyer', 'name avatar phone address')
      .populate('seller', 'name avatar phone address')
      .populate('chat');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check if user is involved in this order
    const userId = req.user.userId;
    if (order.buyer._id.toString() !== userId && order.seller._id.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: order
    });

  } catch (error) {
    console.error('Get order error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching order'
    });
  }
});

// @route   PUT /api/orders/:id/status
// @desc    Update order status
// @access  Private
router.put('/:id/status', [auth, requireVerified], [
  body('status').isIn([
    'placed', 'confirmed', 'ready', 'picked-up', 'delivered', 'cancelled', 'disputed'
  ]).withMessage('Invalid order status'),
  body('note').optional().isLength({ max: 500 }).withMessage('Note cannot exceed 500 characters')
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

    const { status, note } = req.body;
    const userId = req.user.userId;

    const order = await Order.findById(req.params.id)
      .populate('product')
      .populate('chat');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check authorization based on status change
    const isBuyer = order.buyer.toString() === userId;
    const isSeller = order.seller.toString() === userId;

    if (!isBuyer && !isSeller) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Validate status transitions
    const validTransitions = {
      'placed': ['confirmed', 'cancelled'],
      'confirmed': ['ready', 'cancelled'],
      'ready': ['picked-up', 'delivered', 'cancelled'],
      'picked-up': ['delivered', 'disputed'],
      'delivered': ['disputed'],
      'cancelled': [],
      'disputed': []
    };

    if (!validTransitions[order.orderStatus]?.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status transition'
      });
    }

    // Check who can update what status
    const sellerCanUpdate = ['confirmed', 'ready', 'delivered'];
    const buyerCanUpdate = ['picked-up', 'cancelled', 'disputed'];

    if (isSeller && !sellerCanUpdate.includes(status)) {
      return res.status(403).json({
        success: false,
        message: 'Sellers cannot set this status'
      });
    }

    if (isBuyer && !buyerCanUpdate.includes(status)) {
      return res.status(403).json({
        success: false,
        message: 'Buyers cannot set this status'
      });
    }

    // Update order status
    await order.updateStatus(status, note, userId);

    // Update product availability based on order status
    if (status === 'delivered' || status === 'picked-up') {
      order.product.availability = 'sold';
      await order.product.save();
    } else if (status === 'cancelled') {
      order.product.availability = 'available';
      await order.product.save();
    }

    // Add system message to chat
    if (order.chat) {
      const statusMessage = `Order status updated to: ${status.replace('-', ' ').toUpperCase()}`;
      await Chat.findById(order.chat).then(chat => {
        if (chat) {
          return chat.addMessage(userId, statusMessage, 'system');
        }
      });
    }

    res.json({
      success: true,
      message: 'Order status updated successfully',
      data: order
    });

  } catch (error) {
    console.error('Update order status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating order status'
    });
  }
});

// @route   POST /api/orders/:id/cancel
// @desc    Cancel an order
// @access  Private
router.post('/:id/cancel', [auth, requireVerified], [
  body('reason').notEmpty().withMessage('Cancellation reason is required')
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

    const { reason } = req.body;
    const userId = req.user.userId;

    const order = await Order.findById(req.params.id).populate('product');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check if user can cancel
    const isBuyer = order.buyer.toString() === userId;
    const isSeller = order.seller.toString() === userId;

    if (!isBuyer && !isSeller) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Check if order can be cancelled
    if (!['placed', 'confirmed'].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Order cannot be cancelled at this stage'
      });
    }

    // Cancel order
    order.orderStatus = 'cancelled';
    order.cancellationReason = reason;
    order.timeline.push({
      status: 'cancelled',
      note: `Order cancelled: ${reason}`,
      updatedBy: userId
    });

    await order.save();

    // Make product available again
    order.product.availability = 'available';
    await order.product.save();

    res.json({
      success: true,
      message: 'Order cancelled successfully',
      data: order
    });

  } catch (error) {
    console.error('Cancel order error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while cancelling order'
    });
  }
});

module.exports = router;
