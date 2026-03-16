const mongoose = require("mongoose");

const taskSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
    },
    status: { type: String, enum: ["accept", "pending", "reject", "cancelRequest", "completeRequest", "cancel", "complete"], default: "pending" },
    title: { type: String },
    description: { type: String },
    type: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "categories",
    },
    credit_hours: { type: Number },
    schedule_time:
    {
      date: { type: Date },
      start_time: { type: Number },
      end_time: { type: Number },
    },
    location: { type: String },
    taskType: { type: String, enum: ["chat", "home"], default: "home" },
    skills: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "subcategory",
      },
    ],
    task_assign_user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
    },
    task_assign: {
      type: Boolean,
      default: false
    },
    searchCount: {
      type: Number,
      default: 0
    },
    rating: {
      type: Number,
      default: 0
    },
  },
  { timestamps: true }
);

const taskModel = mongoose.model("task", taskSchema);
module.exports = taskModel;
