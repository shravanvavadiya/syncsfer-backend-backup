const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    profileImage: {
      type: String,
    },
    name: {
      type: String,
      required: false,
    },
    email: {
      type: String,
      required: true,
    },
    password: {
      type: String,
    },
    profession: {
      type: String,
    },
    bio: {
      type: String,
    },
    address: {
      type: String,
    },
    socketId: {
      type: String,
    },
    role: {
      type: String,
      enum: ["User", "Admin"],
    },
    loginFrom: {
      type: String,
      enum: ["Email", "Google", "Apple"],
    },
    skills: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "subcategory",
      },
    ],
    userTimeSlots: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "timeslot",
      },
    ],
    refreshToken: {
      type: String,
    },
    isProfileComplete: {
      type: Boolean,
      default: false,
    },
    pushNotification: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "pushnotification",
    },
    emailNotification: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "emailnotification",
    },
    favoriteTasks: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "tasks",
      },
    ],
    notIntrested: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "tasks",
      },
    ],
    starUser: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
      },
    ],
    markUnRead: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
      },
    ],
    isLogin: {
      type: Boolean,
      default: false,
    },
    isOtpVerified: {
      type: Boolean,
      default: false,
    },
    latitude: {
      type: Number,
    },
    longitude: {
      type: Number,
    },
    rating: {
      type: Number,
      default: 0
    },
    favoriteUsers: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        default: []
      },
    ],
    searchCount: {
      type: Number,
      default: 0
    },
    location: {
      type: { type: String, enum: ["Point"] },
      coordinates: { type: [Number], default: [0, 0] }, // [longitude, latitude]
    },
    fcmToken: {
      type: String,
    },
    isInboxNotification: {
      type: Boolean,
      default: true,
    },
    isTaskUpdateNotification: {
      type: Boolean,
      default: true,
    },
    isTaskMassNotification: {
      type: Boolean,
      default: true,
    },

    isRatingNotification: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

userSchema.index({ location: "2dsphere" });


const userModel = mongoose.model("user", userSchema);
module.exports = userModel;
