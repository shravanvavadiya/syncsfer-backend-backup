const mongoose = require("mongoose");

const subCategorySchema = new mongoose.Schema(
  {
    name: { type: String },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "category",
    },
    searchedCnt: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

const categoryModel = mongoose.model("subcategory", subCategorySchema);
module.exports = categoryModel;
