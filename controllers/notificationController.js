const userModel = require('../models/userModel');
const UserNotification = require('../models/UserNotification');

exports.getUserNotifications = async (req, res) => {
  const userId = req.user._id;
  const notifications = await UserNotification.find({ user: userId, isRead: false }).sort({ createdAt: -1 });
  res.json({ status: true, data: notifications });
};

exports.markNotificationRead = async (req, res) => {
  const { notificationId } = req.body;
  await UserNotification.findByIdAndUpdate(notificationId, { isRead: true });
  res.json({ status: true, message: "Notification marked as read" });
};

exports.clearNotifications = async (req, res) => {
  const userId = req.user._id;
  await UserNotification.deleteMany({ user: userId });
  res.json({ status: true, message: "All notifications cleared" });
}; 

exports.updateNotificationSettings = async (req, res) => {
  const { isInboxNotification, isTaskUpdateNotification, isTaskMassNotification, isRatingNotification } = req.body;
  const userId = req.user._id;
  const user = await userModel.findById(userId);
  user.isInboxNotification = isInboxNotification;
  user.isTaskUpdateNotification = isTaskUpdateNotification;
  user.isTaskMassNotification = isTaskMassNotification;
  user.isRatingNotification = isRatingNotification;
  await user.save();
  res.json({ status: true, message: "Notification settings updated" });
};

exports.getNotificationSettings = async (req, res) => {
  const userId = req.user._id;
  const user = await userModel.findById(userId);
  res.json({ status: true, data: {
    isInboxNotification: user.isInboxNotification,
    isTaskUpdateNotification: user.isTaskUpdateNotification,
    isTaskMassNotification: user.isTaskMassNotification,
    isRatingNotification: user.isRatingNotification
  } 
 });
};