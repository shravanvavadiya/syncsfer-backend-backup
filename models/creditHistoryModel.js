const mongoose = require("mongoose");

const creditHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },
    type: {
      type: String,
      enum: ["PURCHASE", "EARNED", "SPENT", "REFUND"],
      required: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    // For purchase transactions
    paymentId: {
      type: String,
    },
    paymentAmount: {
      type: Number,
    },
    paymentCurrency: {
      type: String,
      default: "USD",
    },
    paymentStatus: {
      type: String,
      enum: ["PENDING", "COMPLETED", "FAILED", "REFUNDED"],
    },
    // For task-related credits
    taskId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "task",
    },
    // Balance after transaction
    balanceAfter: {
      type: Number,
      required: true,
    },
    // Additional metadata
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

// Indexes for faster queries
creditHistorySchema.index({ userId: 1, type: 1 });
creditHistorySchema.index({ userId: 1, createdAt: -1 });
creditHistorySchema.index({ paymentId: 1 });

const creditHistoryModel = mongoose.model("credithistory", creditHistorySchema);
module.exports = creditHistoryModel; 