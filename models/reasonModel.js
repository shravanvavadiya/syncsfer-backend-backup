const mongoose = require("mongoose");

const reasonSchema = new mongoose.Schema(
  {
    name: { type: String }
  },
  { timestamps: true }
);

const reasonModel = mongoose.model("reasons", reasonSchema);
module.exports = reasonModel;