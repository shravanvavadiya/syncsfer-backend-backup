const mongoose = require("mongoose");

const notInterestedSchema = new mongoose.Schema(
  {
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "tasks",
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "users",
    },
    reason: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "reasons",
    },
  },
  { timestamps: true }
);

const notInterestedModel = mongoose.model("not-interested", notInterestedSchema);
module.exports = notInterestedModel;
