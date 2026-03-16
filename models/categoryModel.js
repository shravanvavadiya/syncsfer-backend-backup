const mongoose = require("mongoose");

const categorySchema = new mongoose.Schema(
  {
    name: { type: String },
    subCategory: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: "subcategory"
    }],
    searchCount: {
      type: Number,
      default: 0
    },
  },
  { timestamps: true }
);

const categoryModel = mongoose.model("category", categorySchema);
module.exports = categoryModel;