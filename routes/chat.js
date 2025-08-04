const express = require('express');
const { body, validationResult } = require('express-validator');
const Chat = require('../models/Chat');
const { auth } = require('../middleware/auth');
const router = express.Router();

// @route   GET /api/chat
// @desc    Get user's chats
// @access  Private
router.get('/', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const chats = await Chat.find({
      'participants.user': userId,
      'participants.isActive': true,
      isActive: true
    })
    .populate('participants.user', 'name avatar')
    .populate('product', 'title images price')
    .populate('order', 'orderNumber orderStatus')
    .populate('lastMessage.sender', 'name')
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(parseInt(limit));

    const totalChats = await Chat.countDocuments({
      'participants.user': userId,
      'participants.isActive': true,
      isActive: true
    });

    res.json({
      success: true,
      data: {
        chats,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalChats / limit),
          totalChats
        }
      }
    });

  } catch (error) {
    console.error('Get chats error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching chats'
    });
  }
});

// @route   GET /api/chat/:id
// @desc    Get chat messages
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { page = 1, limit = 50 } = req.query;

    const chat = await Chat.findById(req.params.id)
      .populate('participants.user', 'name avatar')
      .populate('product', 'title images price seller')
      .populate('order', 'orderNumber orderStatus')
      .populate('messages.sender', 'name avatar');

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    // Check if user is participant
    const isParticipant = chat.participants.some(
      p => p.user._id.toString() === userId && p.isActive
    );

    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Mark messages as read
    await chat.markAsRead(userId);

    // Paginate messages
    const totalMessages = chat.messages.length;
    const startIndex = Math.max(0, totalMessages - (page * limit));
    const endIndex = totalMessages - ((page - 1) * limit);
    const paginatedMessages = chat.messages.slice(startIndex, endIndex);

    res.json({
      success: true,
      data: {
        chat: {
          ...chat.toObject(),
          messages: paginatedMessages
        },
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalMessages / limit),
          totalMessages,
          hasMore: startIndex > 0
        }
      }
    });

  } catch (error) {
    console.error('Get chat messages error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching chat messages'
    });
  }
});

// @route   POST /api/chat/:id/message
// @desc    Send a message
// @access  Private
router.post('/:id/message', auth, [
  body('content').trim().isLength({ min: 1, max: 1000 }).withMessage('Message must be between 1 and 1000 characters')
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
    const { content, messageType = 'text', attachments = [] } = req.body;

    const chat = await Chat.findById(req.params.id);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    // Check if user is participant
    const isParticipant = chat.participants.some(
      p => p.user.toString() === userId && p.isActive
    );

    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    // Check if chat is blocked
    if (chat.isBlocked) {
      return res.status(403).json({
        success: false,
        message: 'This chat has been blocked'
      });
    }

    // Add message
    await chat.addMessage(userId, content, messageType, attachments);

    // Get the newly added message with populated sender
    await chat.populate('messages.sender', 'name avatar');
    const newMessage = chat.messages[chat.messages.length - 1];

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: newMessage
    });

  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while sending message'
    });
  }
});

// @route   POST /api/chat/start
// @desc    Start a new chat
// @access  Private
router.post('/start', auth, [
  body('participantId').isMongoId().withMessage('Valid participant ID is required'),
  body('productId').optional().isMongoId().withMessage('Valid product ID is required'),
  body('orderId').optional().isMongoId().withMessage('Valid order ID is required')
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
    const { participantId, productId, orderId } = req.body;

    if (userId === participantId) {
      return res.status(400).json({
        success: false,
        message: 'Cannot start chat with yourself'
      });
    }

    // Find or create chat
    const chat = await Chat.findOrCreateChat(
      [userId, participantId],
      productId || null,
      orderId || null
    );

    await chat.populate([
      { path: 'participants.user', select: 'name avatar' },
      { path: 'product', select: 'title images price' },
      { path: 'order', select: 'orderNumber orderStatus' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Chat started successfully',
      data: chat
    });

  } catch (error) {
    console.error('Start chat error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while starting chat'
    });
  }
});

// @route   PUT /api/chat/:id/block
// @desc    Block/unblock a chat
// @access  Private
router.put('/:id/block', auth, async (req, res) => {
  try {
    const userId = req.user.userId;
    const { block = true } = req.body;

    const chat = await Chat.findById(req.params.id);

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: 'Chat not found'
      });
    }

    // Check if user is participant
    const isParticipant = chat.participants.some(
      p => p.user.toString() === userId && p.isActive
    );

    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    chat.isBlocked = block;
    chat.blockedBy = block ? userId : null;
    await chat.save();

    res.json({
      success: true,
      message: `Chat ${block ? 'blocked' : 'unblocked'} successfully`
    });

  } catch (error) {
    console.error('Block chat error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating chat status'
    });
  }
});

module.exports = router;
