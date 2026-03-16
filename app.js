require("dotenv").config()
const express = require("express");
const App = express();
const authRouter = require("./routes/authRoutes")
const categoryRouter = require("./routes/categoryRoutes")
const userRoutes = require("./routes/userRoutes")
const reviewRoutes = require("./routes/reviewRoutes")
const taskRoutes = require("./routes/taskRoutes")
const reasonRoutes = require("./routes/reasonRoutes")
const creditRoutes = require("./routes/creditRoutes")
const reportRoutes = require("./routes/reportRoutes")
const swaggerUi = require('swagger-ui-express');
const cronService = require("./service/cronService")

// Add subscription webhook route BEFORE any body parsing middleware
const creditController = require("./controllers/creditController");

// Handle raw body for Stripe webhooks - this must come BEFORE express.json()
//App.post('/credits/webhook', express.raw({ type: 'application/json' }), creditController.handleWebhook);

// ✅ Only add these AFTER webhook
App.use(express.json());
App.use(express.urlencoded({ extended: false }));
cronService

const swaggerOutputJson = require('./swagger-output.json');
App.use('/swagger-api', swaggerUi.serve, swaggerUi.setup(swaggerOutputJson));

App.use("/auth", authRouter)
App.use("/category", categoryRouter)
App.use("/review", reviewRoutes)
App.use("/task", taskRoutes)
App.use("/reason", reasonRoutes)
App.use("/user", userRoutes)
App.use("/credits", creditRoutes)
App.use('/notifications', require('./routes/notificationRoutes'));
App.use("/report", reportRoutes)
const multer = require("multer");

App.use((err, req, res, next) => {
  if (err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      status: false,
      message: "File too large. Maximum limit is 2MB.",
    });
  }
  next(err);
});

module.exports = App


