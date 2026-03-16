const mongoose = require("mongoose");

const creditSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
      required: true,
    },
    // Credit balances
    purchasedCredits: {
      type: Number,
      default: 0,
    },
    earnedCredits: {
      type: Number,
      default: 0,
    },
    spentCredits: {
      type: Number,
      default: 0,
    },
    availableCredits: {
      type: Number,
      default: 0,
    },
    totalCredits: {
      type: Number,
      default: 0,
    },
    // Maximum credits allowed for this user
    maxCreditsAllowed: {
      type: Number,
      default: 5, // Default limit of 5 credits
    },
  },
  { timestamps: true }
);

// Index for faster queries
creditSchema.index({ userId: 1 });

const creditModel = mongoose.model("credit", creditSchema);
module.exports = creditModel; 