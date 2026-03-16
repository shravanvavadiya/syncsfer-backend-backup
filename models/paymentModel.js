const mongoose = require("mongoose");

const paymentSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },
    paymentId: {
      type: String,
      required: true,
      unique: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: "USD",
    },
    creditsPurchased: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ["PENDING", "COMPLETED", "FAILED", "REFUNDED"],
      default: "PENDING",
    },
    paymentMethod: {
      type: String,
      enum: ["CREDIT_CARD", "DEBIT_CARD", "BANK_TRANSFER", "WALLET", "STRIPE_CHECKOUT", "STRIPE_SUBSCRIPTION"],
      required: true,
    },
    gateway: {
      type: String,
      default: "DUMMY_GATEWAY",
    },
    gatewayTransactionId: {
      type: String,
    },
    gatewayResponse: {
      type: mongoose.Schema.Types.Mixed,
    },
    // Billing information
    billingDetails: {
      name: String,
      email: String,
      phone: String,
      address: String,
    },
    // Error details if payment fails
    errorMessage: {
      type: String,
    },
    errorCode: {
      type: String,
    },
    // Refund information
    refundedAt: {
      type: Date,
    },
    refundAmount: {
      type: Number,
    },
    refundReason: {
      type: String,
    },
  },
  { timestamps: true }
);

// Indexes for faster queries
paymentSchema.index({ userId: 1 });
paymentSchema.index({ paymentId: 1 });
paymentSchema.index({ status: 1 });
paymentSchema.index({ createdAt: -1 });

const paymentModel = mongoose.model("payment", paymentSchema);
module.exports = paymentModel; 