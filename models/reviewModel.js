const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "user" },
    taskUser: { type: mongoose.Schema.Types.ObjectId, ref: "user" },
    task: { type: mongoose.Schema.Types.ObjectId, ref: "task" },
    rating: { type: Number },
    caption: { type: String },
    reviewEditExpire: { type: Number }
  },
  { timestamps: true }
);

const reviewModel = mongoose.model("review", reviewSchema)
module.exports = reviewModel