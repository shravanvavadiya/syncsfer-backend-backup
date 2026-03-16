const reportModel = require("../models/reportModel");
const userModel = require("../models/userModel");
const Joi = require("../service/joiValidation");
const { uploadSingleImage } = require("../service/s3Service");

// Create Report
exports.createReport = async (req, res, next) => {
  try {
    // #swagger.tags = ['Report']
    /*  #swagger.requestBody = {
            required: true,
            content: {
                "multipart/form-data": {
                    schema: {
                        type: "object",
                        properties: {
                            reportedUserId: {
                                type: "string",
                                description: "ID of the user being reported"
                            },
                            title: {
                                type: "string",
                                description: "Title of the report"
                            },
                            description: {
                                type: "string",
                                description: "Description of the report"
                            },
                            image: {
                                type: "string",
                                format: "binary",
                                description: "Image file (optional)"
                            }
                        },
                        required: ["reportedUserId", "title", "description"]
                    }  
                }
            }
        } 
    */

    const { reportedUserId, title, description } = req.body;
    const reporterId = req.user._id;
    
    // Get reporter details from database to get email
    const reporter = await userModel.findById(reporterId);
    if (!reporter) {
      return res.status(404).json({
        success: false,
        message: "Reporter user not found",
      });
    }
    
    const reporterEmail = reporter.email;

    // Validation
    if (!reportedUserId || !title || !description) {
      return res.status(400).json({
        success: false,
        message: "Reported User ID, Title, and Description are required",
      });
    }

    // Check if reported user exists
    const reportedUser = await userModel.findById(reportedUserId);
    if (!reportedUser) {
      return res.status(404).json({
        success: false,
        message: "Reported user not found",
      });
    }

    // Check if user is trying to report themselves
    if (reporterId.toString() === reportedUserId.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot report yourself",
      });
    }

    // Upload image to S3 if provided
    let imageUrl = null;
    if (req.file) {
      imageUrl = await uploadSingleImage(req.file);
      console.log("Uploaded image URL:", imageUrl);
    }

    // Create report
    const newReport = await reportModel.create({
      reporterEmail,
      reporterId,
      reportedUserId,
      title,
      image: imageUrl,
      description,
    });

    const populatedReport = await reportModel
      .findById(newReport._id)
      .populate("reporterId", "name email profileImage")
      .populate("reportedUserId", "name email profileImage");

    return res.status(201).json({
      success: true,
      message: "Report created successfully",
      data: populatedReport,
    });
  } catch (error) {
    console.error("Error in createReport:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

// Get All Reports (Admin)
exports.getAllReports = async (req, res, next) => {
  try {
    // #swagger.tags = ['Report']

    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    // Check if user is admin (optional - you can add role check here)
    // if (req.user.role !== "Admin") {
    //   return res.status(403).json({
    //     success: false,
    //     message: "Access denied. Admin only.",
    //   });
    // }

    const reports = await reportModel
      .find({})
      .populate("reporterId", "name email profileImage")
      .populate("reportedUserId", "name email profileImage")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const totalReports = await reportModel.countDocuments({});

    return res.status(200).json({
      success: true,
      message: "Reports fetched successfully",
      data: {
        reports,
        pagination: {
          total: totalReports,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(totalReports / limit),
        },
      },
    });
  } catch (error) {
    console.error("Error in getAllReports:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

// Get Report By ID
exports.getReportById = async (req, res, next) => {
  try {
    // #swagger.tags = ['Report']

    const { id } = req.params;

    const report = await reportModel
      .findById(id)
      .populate("reporterId", "name email profileImage profession")
      .populate("reportedUserId", "name email profileImage profession");

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Report fetched successfully",
      data: report,
    });
  } catch (error) {
    console.error("Error in getReportById:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

// Delete Report (Admin)
exports.deleteReport = async (req, res, next) => {
  try {
    // #swagger.tags = ['Report']

    const { id } = req.params;

    // Check if user is admin (optional)
    // if (req.user.role !== "Admin") {
    //   return res.status(403).json({
    //     success: false,
    //     message: "Access denied. Admin only.",
    //   });
    // }

    const report = await reportModel.findByIdAndDelete(id);

    if (!report) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Report deleted successfully",
    });
  } catch (error) {
    console.error("Error in deleteReport:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

