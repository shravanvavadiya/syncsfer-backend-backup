const express = require("express");
const router = express.Router();
const { createReason, getAllReason } = require("../controllers/reasonControllers");
const authVerify = require("../service/authValidation");

router.post("/create", authVerify, createReason)
router.get("/getAll", getAllReason)


const taskRoutes = router
module.exports = taskRoutes
