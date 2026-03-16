const { sendNotificationToDevice } = require('./fcmService');
const userModel = require('../models/userModel');
const pushNotificationModel = require('../models/pushNotificationModel');
const UserNotification = require('../models/UserNotification');

// Notification types for task workflow
const NOTIFICATION_TYPES = {
  TASK_CREATED: 'TASK_CREATED',
  TASK_REQUESTED: 'TASK_REQUESTED',
  TASK_ACCEPTED: 'TASK_ACCEPTED',
  TASK_REJECTED: 'TASK_REJECTED',
  TASK_CANCELLED: 'TASK_CANCELLED',
  TASK_COMPLETED: 'TASK_COMPLETED',
  TASK_CANCEL_REQUESTED: 'TASK_CANCEL_REQUESTED',
  TASK_COMPLETE_REQUESTED: 'TASK_COMPLETE_REQUESTED',
  TASK_CANCEL_REQUEST_ACCEPTED: 'TASK_CANCEL_REQUEST_ACCEPTED',
  TASK_CANCEL_REQUEST_REJECTED: 'TASK_CANCEL_REQUEST_REJECTED',
  TASK_COMPLETE_REQUEST_ACCEPTED: 'TASK_COMPLETE_REQUEST_ACCEPTED',
  TASK_COMPLETE_REQUEST_REJECTED: 'TASK_COMPLETE_REQUEST_REJECTED',
  TASK_MESSAGE: 'TASK_MESSAGE',
  TASK_INBOX: 'TASK_INBOX',
  DUA_TASK:"DUA_TASK",
  RATING_NOTIFICATION: 'RATING_NOTIFICATION'
};

// Helper function to ensure all values are strings
const ensureStringValues = (obj) => {
  const result = {};
  for (const [key, value] of Object.entries(obj)) {
    result[key] = value !== null && value !== undefined ? String(value) : '';
  }
  return result;
};

// Get notification content based on type
const getNotificationContent = (type, taskData, userData, notificationSourceType, ownerId, additionalUserInfo = null) => {
  const taskTitle = taskData?.title || 'Task';
  const userName = userData?.name || 'User';

  // Extract individual fields from additionalUserInfo
  const isStarUser = additionalUserInfo?.isStarUser || false;
  const isMarkUnRead = additionalUserInfo?.isMarkUnRead || false;

  switch (type) {
    case NOTIFICATION_TYPES.TASK_CREATED:
      return {
        title: 'New Task Available',
        body: `A new task "${taskTitle}" has been created and is available for you.`,
        data: ensureStringValues({
          type: 'TASK_CREATED',
          taskId: taskData._id?.toString() || '',
          taskTitle: taskTitle || '',
          notificationType: notificationSourceType || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    case NOTIFICATION_TYPES.TASK_REQUESTED:
      return {
        title: 'Task Request Received',
        body: `${userName} has requested to work on your task "${taskTitle}".`,
        data: ensureStringValues({
          type: 'TASK_REQUESTED',
          taskId: taskData._id?.toString() || '',
          taskTitle: taskTitle || '',
          requesterId: userData._id?.toString() || '',
          requesterName: userName || '',
          notificationType: notificationSourceType || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    case NOTIFICATION_TYPES.TASK_ACCEPTED:
      return {
        title: 'Task Request Accepted',
        body: `Your request for task "${taskTitle}" has been accepted!`,
        data: ensureStringValues({
          type: 'TASK_ACCEPTED',
          taskId: taskData._id?.toString() || '',
          taskTitle: taskTitle || '',
          notificationType: notificationSourceType || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    case NOTIFICATION_TYPES.TASK_REJECTED:
      return {
        title: 'Task Request Rejected',
        body: `Your request for task "${taskTitle}" has been rejected.`,
        data: ensureStringValues({
          type: 'TASK_REJECTED',
          taskId: taskData._id?.toString() || '',
          taskTitle: taskTitle || '',
          notificationType: notificationSourceType || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    case NOTIFICATION_TYPES.TASK_CANCELLED:
      return {
        title: 'Task Cancelled',
        body: `The task "${taskTitle}" has been cancelled.`,
        data: ensureStringValues({
          type: 'TASK_CANCELLED',
          taskId: taskData._id?.toString() || '',
          taskTitle: taskTitle || '',
          notificationType: notificationSourceType || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    case NOTIFICATION_TYPES.TASK_COMPLETED:
      return {
        title: 'Task Completed',
        body: `Congratulations! The task "${taskTitle}" has been completed successfully.`,
        data: ensureStringValues({
          type: 'TASK_COMPLETED',
          taskId: taskData._id?.toString() || '',
          taskTitle: taskTitle || '',
          notificationType: notificationSourceType || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    case NOTIFICATION_TYPES.TASK_CANCEL_REQUESTED:
      return {
        title: 'Task Cancellation Requested',
        body: `${userName} has requested to cancel the task "${taskTitle}".`,
        data: ensureStringValues({
          type: 'TASK_CANCEL_REQUESTED',
          taskId: taskData._id?.toString() || '',
          taskTitle: taskTitle || '',
          requesterId: userData._id?.toString() || '',
          requesterName: userName || '',
          notificationType: notificationSourceType || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    case NOTIFICATION_TYPES.TASK_COMPLETE_REQUESTED:
      return {
        title: 'Task Completion Requested',
        body: `${userName} has requested to mark the task "${taskTitle}" as completed.`,
        data: ensureStringValues({
          type: 'TASK_COMPLETE_REQUESTED',
          taskId: taskData._id?.toString() || '',
          taskTitle: taskTitle || '',
          requesterId: userData._id?.toString() || '',
          requesterName: userName || '',
          notificationType: notificationSourceType || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    case NOTIFICATION_TYPES.TASK_CANCEL_REQUEST_ACCEPTED:
      return {
        title: 'Cancellation Request Accepted',
        body: `Your request to cancel task "${taskTitle}" has been accepted.`,
        data: ensureStringValues({
          type: 'TASK_CANCEL_REQUEST_ACCEPTED',
          notificationType: notificationSourceType || '',
          taskId: taskData._id?.toString() || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    case NOTIFICATION_TYPES.TASK_CANCEL_REQUEST_REJECTED:
      return {
        title: 'Cancellation Request Rejected',
        body: `Your request to cancel task "${taskTitle}" has been rejected.`,
        data: ensureStringValues({
          type: 'TASK_CANCEL_REQUEST_REJECTED',
          notificationType: notificationSourceType || '',
          taskId: taskData._id?.toString() || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    case NOTIFICATION_TYPES.TASK_COMPLETE_REQUEST_ACCEPTED:
      return {
        title: 'Completion Request Accepted',
        body: `Your request to complete task "${taskTitle}" has been accepted!`,
        data: ensureStringValues({
          type: 'TASK_COMPLETE_REQUEST_ACCEPTED',
          notificationType: notificationSourceType || '',
          taskId: taskData._id?.toString() || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    case NOTIFICATION_TYPES.TASK_COMPLETE_REQUEST_REJECTED:
      return {
        title: 'Completion Request Rejected',
        body: `Your request to complete task "${taskTitle}" has been rejected.`,
        data: ensureStringValues({
          type: 'TASK_COMPLETE_REQUEST_REJECTED',
          notificationType: notificationSourceType || '',
          taskId: taskData._id?.toString() || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    case NOTIFICATION_TYPES.TASK_MESSAGE:
      return {
        title: 'New Task Message',
        body: `${userName} sent a message about task "${taskTitle}".`,
        data: ensureStringValues({
          type: 'TASK_MESSAGE',
          taskId: taskData._id?.toString() || '',
          taskTitle: taskTitle || '',
          senderId: userData._id?.toString() || '',
          senderName: userName || '',
          notificationType: notificationSourceType || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };
      case NOTIFICATION_TYPES.TASK_INBOX:
      return {
        title: 'New Task Message',
        body: `${userName} sent a message about task "${taskTitle}".`,
        data: ensureStringValues({
          type: 'TASK_INBOX',
          taskId: taskData._id?.toString() || '',
          taskTitle: taskTitle || '',
          senderId: userData._id?.toString() || '',
          senderName: userName || '',
          notificationType: notificationSourceType || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };
      case NOTIFICATION_TYPES.DUA_TASK:
      return {
        title: 'New DUA Task',
        body: `${userName} has created a new DUA task.`,
        data: ensureStringValues({
          type: 'DUA_TASK',
          notificationType: notificationSourceType || '',
          taskId: taskData._id?.toString() || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };
    case NOTIFICATION_TYPES.RATING_NOTIFICATION:
      return {
        title: 'You received a new review!',
        body: `${userName} has given you a rating for task "${taskTitle}".`,
        data: ensureStringValues({
          type: 'RATING_NOTIFICATION',
          taskId: taskData._id?.toString() || '',
          taskTitle: taskTitle || '',
          reviewerId: userData?._id?.toString() || '',
          reviewerName: userName || '',
          notificationType: notificationSourceType || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };

    default:
      return {
        title: 'Task Update',
        body: `There's an update for task "${taskTitle}".`,
        data: ensureStringValues({
          type: 'TASK_UPDATE',
          taskId: taskData._id?.toString() || '',
          taskTitle: taskTitle || '',
          notificationType: notificationSourceType || '',
          ownerId: ownerId?.toString() || '',
          isStarUser: isStarUser.toString(),
          isMarkUnRead: isMarkUnRead.toString()
        })
      };
  }
};

// Check if user has notifications enabled for specific type
const isNotificationEnabled = async (userId, notificationType) => {
  try {
    const user = await userModel.findById(userId);
    if (!user) {
      return true; // Default to enabled if user not found
    }

    const taskUpdateTypes = [
      NOTIFICATION_TYPES.TASK_CREATED,
      NOTIFICATION_TYPES.TASK_REQUESTED,
      NOTIFICATION_TYPES.TASK_ACCEPTED,
      NOTIFICATION_TYPES.TASK_REJECTED,
      NOTIFICATION_TYPES.TASK_CANCELLED,
      NOTIFICATION_TYPES.TASK_COMPLETED,
      NOTIFICATION_TYPES.TASK_CANCEL_REQUESTED,
      NOTIFICATION_TYPES.TASK_COMPLETE_REQUESTED,
      NOTIFICATION_TYPES.TASK_CANCEL_REQUEST_ACCEPTED,
      NOTIFICATION_TYPES.TASK_CANCEL_REQUEST_REJECTED,
      NOTIFICATION_TYPES.TASK_COMPLETE_REQUEST_ACCEPTED,
      NOTIFICATION_TYPES.TASK_COMPLETE_REQUEST_REJECTED,
    ];

    if (notificationType === NOTIFICATION_TYPES.TASK_MASS) {
      return user.isTaskMassNotification === true;
    }

    if (taskUpdateTypes.includes(notificationType)) {
      return user.isTaskUpdateNotification === true;
    }

    if (notificationType === NOTIFICATION_TYPES.TASK_INBOX) {
      return user.isInboxNotification === true;
    }

    if (notificationType === NOTIFICATION_TYPES.RATING_NOTIFICATION) {
      return user.isRatingNotification === true;
    }

    return true; // Default to true for unknown types

  } catch (error) {
    console.error('Error checking notification settings:', error);
    return true; // Default to enabled on error
  }
};


// Send notification to user
const sendTaskNotification = async (userId, notificationType, taskData, userData = null, notificationSourceType, ownerId, additionalUserInfo = null) => {
  try {
    // Check if notifications are enabled for this user and type
    const isEnabled = await isNotificationEnabled(userId, notificationType);
    if (!isEnabled) {
      console.log(`Notifications disabled for user ${userId} and type ${notificationType}`);
      return { success: false, reason: 'Notifications disabled' };
    }

    // Get user's FCM token
    const user = await userModel.findById(userId);
    if (!user || !user.fcmToken) {
      console.log(`No FCM token found for user ${userId}`);
      return { success: false, reason: 'No FCM token' };
    }

    // Get notification content
    const notificationContent = getNotificationContent(notificationType, taskData, userData, notificationSourceType, ownerId, additionalUserInfo);

    // Send notification
    const result = await sendNotificationToDevice(user.fcmToken, notificationContent);
    
    // Store notification in DB
    try {
      const savedNotification = await UserNotification.create({
        user: userId,
        type: notificationType,
        title: notificationContent.title,
        body: notificationContent.body,
        data: notificationContent.data,
        isRead: false
      });
      console.log(`Notification saved to DB for user ${userId}:`, savedNotification._id);
    } catch (dbError) {
      console.error('Error saving notification to DB:', dbError);
      console.error('Notification data that failed to save:', {
        user: userId,
        type: notificationType,
        title: notificationContent.title,
        body: notificationContent.body,
        data: notificationContent.data
      });
    }

    console.log(`Notification sent to user ${userId}:`, {
      type: notificationType,
      success: result.success,
      error: result.error
    });

    return result;
  } catch (error) {
    console.error('Error sending task notification:', error);
    return { success: false, error: error.message };
  }
};

// Send notification to multiple users
const sendTaskNotificationToMultipleUsers = async (userIds, notificationType, taskData, userData = null, notificationSourceType = "task", ownerId = null, additionalUserInfo = null) => {
  try {
    const results = [];
    
    for (const userId of userIds) {
      const result = await sendTaskNotification(userId, notificationType, taskData, userData, notificationSourceType, ownerId, additionalUserInfo);
      results.push({ userId, ...result });
    }

    return results;
  } catch (error) {
    console.error('Error sending notifications to multiple users:', error);
    return { success: false, error: error.message };
  }
};

module.exports = {
  NOTIFICATION_TYPES,
  sendTaskNotification,
  sendTaskNotificationToMultipleUsers,
  getNotificationContent,
  isNotificationEnabled,
}; 