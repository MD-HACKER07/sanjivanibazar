const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  orderNumber: {
    type: String,
    required: true,
    unique: true,
    default: function() {
      return 'SUB' + Date.now() + Math.floor(Math.random() * 1000);
    }
  },
  buyer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  seller: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: 1,
    default: 1
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  paymentMethod: {
    type: String,
    required: true,
    enum: ['cod', 'upi', 'card', 'wallet', 'free']
  },
  paymentStatus: {
    type: String,
    required: true,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending'
  },
  orderStatus: {
    type: String,
    required: true,
    enum: ['placed', 'confirmed', 'ready', 'picked-up', 'delivered', 'cancelled', 'disputed'],
    default: 'placed'
  },
  deliveryMethod: {
    type: String,
    required: true,
    enum: ['pickup', 'delivery', 'meetup'],
    default: 'pickup'
  },
  deliveryAddress: {
    building: String,
    room: String,
    landmark: String,
    instructions: String
  },
  meetupLocation: {
    place: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    },
    scheduledTime: Date
  },
  timeline: [{
    status: String,
    timestamp: {
      type: Date,
      default: Date.now
    },
    note: String,
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  }],
  chat: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Chat'
  },
  review: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Review'
  },
  cancellationReason: String,
  refundAmount: {
    type: Number,
    default: 0
  },
  commission: {
    type: Number,
    default: 0
  },
  notes: String,
  expiresAt: {
    type: Date,
    default: function() {
      return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days
    }
  }
}, {
  timestamps: true
});

// Indexes
orderSchema.index({ buyer: 1, createdAt: -1 });
orderSchema.index({ seller: 1, createdAt: -1 });
orderSchema.index({ orderNumber: 1 });
orderSchema.index({ orderStatus: 1 });
orderSchema.index({ paymentStatus: 1 });

// Virtual for order age
orderSchema.virtual('orderAge').get(function() {
  return Math.floor((Date.now() - this.createdAt) / (1000 * 60 * 60 * 24));
});

// Method to update order status
orderSchema.methods.updateStatus = function(newStatus, note, updatedBy) {
  this.orderStatus = newStatus;
  this.timeline.push({
    status: newStatus,
    note: note,
    updatedBy: updatedBy
  });
  return this.save();
};

// Method to calculate commission
orderSchema.methods.calculateCommission = function() {
  const commissionRate = 0.02; // 2% commission
  this.commission = this.totalAmount * commissionRate;
  return this.commission;
};

module.exports = mongoose.model('Order', orderSchema);
