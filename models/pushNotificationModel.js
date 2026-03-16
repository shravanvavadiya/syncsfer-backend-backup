const mongoose = require("mongoose");

const pushNotificationSchema = new mongoose.Schema(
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
    task_messages: {
      type: Boolean,
      default: true,
    },
    rating_reminders: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const pushNotificationModel = mongoose.model(
  "pushnotification",
  pushNotificationSchema
);
module.exports = pushNotificationModel;
