const mongoose = require("mongoose");

const emailNotificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
    },
    inbox_messages: {
      type: Boolean,
      default: true,
    },
    task_updates: {
      type: Boolean,
      default: true,
    },
    task_startdate: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const emailNotificationModel = mongoose.model(
  "emailnotification",
  emailNotificationSchema
);
module.exports = emailNotificationModel;
