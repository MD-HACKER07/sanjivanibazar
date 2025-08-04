const express = require('express');
const { body, validationResult } = require('express-validator');
const Order = require('../models/Order');
const { auth, requireVerified } = require('../middleware/auth');
const router = express.Router();

// Mock payment processing - In production, integrate with actual payment gateways
const processPayment = async (paymentMethod, amount, paymentDetails) => {
  // Simulate payment processing delay
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Mock success/failure based on payment method
  const successRate = {
    'upi': 0.95,
    'card': 0.92,
    'wallet': 0.98,
    'cod': 1.0,
    'free': 1.0
  };
  
  const isSuccess = Math.random() < (successRate[paymentMethod] || 0.9);
  
  return {
    success: isSuccess,
    transactionId: isSuccess ? 'TXN' + Date.now() + Math.floor(Math.random() * 1000) : null,
    message: isSuccess ? 'Payment processed successfully' : 'Payment failed. Please try again.'
  };
};

// @route   POST /api/payments/process
// @desc    Process payment for an order
// @access  Private
router.post('/process', [auth, requireVerified], [
  body('orderId').isMongoId().withMessage('Valid order ID is required'),
  body('paymentMethod').isIn(['cod', 'upi', 'card', 'wallet', 'free']).withMessage('Invalid payment method'),
  body('paymentDetails').optional().isObject().withMessage('Payment details must be an object')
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
    const { orderId, paymentMethod, paymentDetails = {} } = req.body;

    // Get order details
    const order = await Order.findById(orderId)
      .populate('product', 'title price')
      .populate('buyer', 'name email')
      .populate('seller', 'name email');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check if user is the buyer
    if (order.buyer._id.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Only the buyer can process payment for this order'
      });
    }

    // Check if payment is already completed
    if (order.paymentStatus === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Payment has already been completed for this order'
      });
    }

    // Check if order is in valid state for payment
    if (!['placed', 'confirmed'].includes(order.orderStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Order is not in a valid state for payment processing'
      });
    }

    // Process payment based on method
    let paymentResult;

    try {
      switch (paymentMethod) {
        case 'cod':
          // Cash on Delivery - no immediate payment processing needed
          paymentResult = {
            success: true,
            transactionId: 'COD_' + order.orderNumber,
            message: 'Cash on Delivery confirmed'
          };
          break;

        case 'upi':
          // UPI Payment processing
          if (!paymentDetails.upiId) {
            return res.status(400).json({
              success: false,
              message: 'UPI ID is required for UPI payments'
            });
          }
          paymentResult = await processPayment('upi', order.totalAmount, paymentDetails);
          break;

        case 'card':
          // Card Payment processing
          if (!paymentDetails.cardNumber || !paymentDetails.expiryMonth || 
              !paymentDetails.expiryYear || !paymentDetails.cvv) {
            return res.status(400).json({
              success: false,
              message: 'Complete card details are required for card payments'
            });
          }
          paymentResult = await processPayment('card', order.totalAmount, paymentDetails);
          break;

        case 'wallet':
          // Digital Wallet processing
          if (!paymentDetails.walletType) {
            return res.status(400).json({
              success: false,
              message: 'Wallet type is required for wallet payments'
            });
          }
          paymentResult = await processPayment('wallet', order.totalAmount, paymentDetails);
          break;

        case 'free':
          // Free items
          if (order.totalAmount > 0) {
            return res.status(400).json({
              success: false,
              message: 'Free payment method can only be used for free items'
            });
          }
          paymentResult = {
            success: true,
            transactionId: 'FREE_' + order.orderNumber,
            message: 'Free item confirmed'
          };
          break;

        default:
          return res.status(400).json({
            success: false,
            message: 'Unsupported payment method'
          });
      }

      // Update order based on payment result
      if (paymentResult.success) {
        order.paymentStatus = paymentMethod === 'cod' ? 'pending' : 'completed';
        order.paymentMethod = paymentMethod;
        
        // Add payment timeline entry
        order.timeline.push({
          status: 'payment_processed',
          note: paymentResult.message,
          updatedBy: userId
        });

        // Calculate and set commission
        order.calculateCommission();

        await order.save();

        res.json({
          success: true,
          message: paymentResult.message,
          data: {
            orderId: order._id,
            orderNumber: order.orderNumber,
            transactionId: paymentResult.transactionId,
            paymentStatus: order.paymentStatus,
            totalAmount: order.totalAmount,
            paymentMethod: order.paymentMethod
          }
        });

      } else {
        // Payment failed
        order.paymentStatus = 'failed';
        order.timeline.push({
          status: 'payment_failed',
          note: paymentResult.message,
          updatedBy: userId
        });

        await order.save();

        res.status(400).json({
          success: false,
          message: paymentResult.message,
          data: {
            orderId: order._id,
            orderNumber: order.orderNumber,
            paymentStatus: order.paymentStatus
          }
        });
      }

    } catch (paymentError) {
      console.error('Payment processing error:', paymentError);
      
      // Update order status to failed
      order.paymentStatus = 'failed';
      order.timeline.push({
        status: 'payment_error',
        note: 'Payment processing encountered an error',
        updatedBy: userId
      });
      await order.save();

      res.status(500).json({
        success: false,
        message: 'Payment processing failed due to technical error'
      });
    }

  } catch (error) {
    console.error('Process payment error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while processing payment'
    });
  }
});

// @route   POST /api/payments/refund
// @desc    Process refund for an order
// @access  Private
router.post('/refund', [auth, requireVerified], [
  body('orderId').isMongoId().withMessage('Valid order ID is required'),
  body('reason').trim().isLength({ min: 10, max: 500 }).withMessage('Refund reason must be between 10 and 500 characters'),
  body('refundAmount').optional().isFloat({ min: 0 }).withMessage('Refund amount must be non-negative')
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
    const { orderId, reason, refundAmount } = req.body;

    const order = await Order.findById(orderId)
      .populate('product', 'title price')
      .populate('buyer', 'name email')
      .populate('seller', 'name email');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check if user is involved in the order
    const isBuyer = order.buyer._id.toString() === userId;
    const isSeller = order.seller._id.toString() === userId;

    if (!isBuyer && !isSeller) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Check if order is eligible for refund
    if (order.paymentStatus !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Only completed payments can be refunded'
      });
    }

    if (order.paymentStatus === 'refunded') {
      return res.status(400).json({
        success: false,
        message: 'Order has already been refunded'
      });
    }

    // Calculate refund amount
    const finalRefundAmount = refundAmount || order.totalAmount;

    if (finalRefundAmount > order.totalAmount) {
      return res.status(400).json({
        success: false,
        message: 'Refund amount cannot exceed the original payment amount'
      });
    }

    // Process refund (mock implementation)
    const refundResult = await processRefund(order.paymentMethod, finalRefundAmount, order);

    if (refundResult.success) {
      order.paymentStatus = 'refunded';
      order.refundAmount = finalRefundAmount;
      order.timeline.push({
        status: 'refunded',
        note: `Refund processed: ${reason}`,
        updatedBy: userId
      });

      await order.save();

      res.json({
        success: true,
        message: 'Refund processed successfully',
        data: {
          orderId: order._id,
          orderNumber: order.orderNumber,
          refundAmount: finalRefundAmount,
          refundTransactionId: refundResult.transactionId
        }
      });

    } else {
      res.status(400).json({
        success: false,
        message: 'Refund processing failed'
      });
    }

  } catch (error) {
    console.error('Process refund error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while processing refund'
    });
  }
});

// Mock refund processing function
const processRefund = async (paymentMethod, amount, order) => {
  // Simulate refund processing
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  return {
    success: true,
    transactionId: 'REFUND_' + Date.now(),
    message: 'Refund processed successfully'
  };
};

// @route   GET /api/payments/methods
// @desc    Get available payment methods
// @access  Public
router.get('/methods', (req, res) => {
  const paymentMethods = [
    {
      id: 'upi',
      name: 'UPI',
      description: 'Pay using UPI ID (Google Pay, PhonePe, Paytm, etc.)',
      icon: 'upi-icon',
      isActive: true,
      processingFee: 0
    },
    {
      id: 'card',
      name: 'Credit/Debit Card',
      description: 'Pay using your credit or debit card',
      icon: 'card-icon',
      isActive: true,
      processingFee: 2.5 // 2.5% processing fee
    },
    {
      id: 'wallet',
      name: 'Digital Wallet',
      description: 'Pay using digital wallets (Paytm, Amazon Pay, etc.)',
      icon: 'wallet-icon',
      isActive: true,
      processingFee: 1.5
    },
    {
      id: 'cod',
      name: 'Cash on Delivery',
      description: 'Pay when you receive the item',
      icon: 'cod-icon',
      isActive: true,
      processingFee: 0
    },
    {
      id: 'free',
      name: 'Free',
      description: 'For free items and exchanges',
      icon: 'free-icon',
      isActive: true,
      processingFee: 0
    }
  ];

  res.json({
    success: true,
    data: paymentMethods
  });
});

// @route   GET /api/payments/order/:orderId
// @desc    Get payment details for an order
// @access  Private
router.get('/order/:orderId', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const order = await Order.findById(req.params.orderId)
      .populate('product', 'title images price')
      .populate('buyer', 'name email')
      .populate('seller', 'name email');

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found'
      });
    }

    // Check if user is involved in the order
    const isBuyer = order.buyer._id.toString() === userId;
    const isSeller = order.seller._id.toString() === userId;

    if (!isBuyer && !isSeller) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: {
        orderId: order._id,
        orderNumber: order.orderNumber,
        totalAmount: order.totalAmount,
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        refundAmount: order.refundAmount,
        commission: order.commission,
        timeline: order.timeline.filter(t => 
          t.status.includes('payment') || t.status.includes('refund')
        )
      }
    });

  } catch (error) {
    console.error('Get payment details error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching payment details'
    });
  }
});

module.exports = router;
