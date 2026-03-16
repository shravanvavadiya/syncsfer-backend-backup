const express = require("express");
const router = express.Router();
const { 
  createReport, 
  getAllReports, 
  getReportById,
  deleteReport
} = require("../controllers/reportControllers");
const authVerify = require("../service/authValidation");
const { uploadReportImage } = require("../service/fileUpload");

router.post("/create", authVerify, uploadReportImage(), createReport);
router.get("/getAll", authVerify, getAllReports);
router.get("/get/:id", authVerify, getReportById);
router.delete("/delete/:id", authVerify, deleteReport);

const reportRoutes = router;
module.exports = reportRoutes;

