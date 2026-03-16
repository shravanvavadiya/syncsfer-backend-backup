const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const authVerify = require("../service/authValidation");

router.get('/', authVerify, notificationController.getUserNotifications);
router.post('/read', authVerify, notificationController.markNotificationRead);
router.delete('/clear', authVerify, notificationController.clearNotifications);
router.post('/update-notification-settings', authVerify, notificationController.updateNotificationSettings);
router.get('/get-notification-settings', authVerify, notificationController.getNotificationSettings);

module.exports = router; 