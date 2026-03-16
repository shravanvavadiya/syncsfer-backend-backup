const reviewModel = require("../models/reviewModel");
const userModel = require("../models/userModel");
const taskModel = require("../models/taskModel");
const { findUserById } = require("./userControllers");
const { sendTaskNotification, NOTIFICATION_TYPES } = require("../service/notificarionservice");

exports.createReview = async (req, res, next) => {
  try {
    // #swagger.tags = ['Review']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    /* #swagger.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        $ref: "#/components/schemas/createReview"
                    }  
                }
            }
        } 
    */

    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);

    const { task, rating, caption,taskUser } = req.body;

    const findReviewerUser = await userModel.findById(req.user._id);
    if (!findReviewerUser) {
      return res.status(404).json({ status: false, message: "User Not Found" });
    }

    const findTask = await taskModel.findOne({ _id: task });
    // Check if review already exists
    const existingReview = await exports.checkExistReview(userId, findTask._id);
    if (existingReview) {
      return res.status(400).json({ status: false, message: "Review already exists for this task" });
    }

    const reviewEditExpire = 20 * 60 * 1000;

    const reviewCreate = await reviewModel.create({
      user: userDetails?._id,
      task: findTask._id,
      taskUser: taskUser,
      rating: +rating,
      caption: caption,
      reviewEditExpire: Date.now() + reviewEditExpire,
    });

    // Send notification to the user who is being reviewed
    console.log('Sending rating notification to user:', taskUser);
    const notificationResult = await sendTaskNotification(
      taskUser, // userId to notify
      NOTIFICATION_TYPES.RATING_NOTIFICATION, // notification type
      findTask, // task data
      findReviewerUser, // user who gave the review
      "task", // notification source type
      userId // ownerId (the reviewer)
    );
    console.log('Rating notification result:', notificationResult);

    const findAllUserReview = await reviewModel.aggregate([
      { $match: { taskUser: taskUser } },
      {
        $group: {
          _id: "$userId",
          averageRating: { $avg: "$rating" } // Assuming "rating" is the field storing ratings
        }
      }
    ])
    const findAllTaskReview = await reviewModel.aggregate([
      { $match: { task: task} },
      {
        $group: {
          _id: "$task",
          averageRating: { $avg: "$rating" } // Assuming "rating" is the field storing ratings
        }
      }
    ])
    await userModel.findOneAndUpdate({ _id: taskUser }, { rating: findAllUserReview[0]?.averageRating })
    await taskModel.findOneAndUpdate({ _id: task }, { rating: findAllTaskReview[0]?.averageRating })
    res.status(200).json({
      status: true,
      message: "Review Create Successfully",
      data: reviewCreate,
    });
  } catch (error) {
    console.log("createReview--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.editReview = async (req, res, next) => {
  try {
    // #swagger.tags = ['Review']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    /* #swagger.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        $ref: "#/components/schemas/createReview"
                    }  
                }
            }
        } 
    */

    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);

    const { task, rating, caption } = req.body;

    const findReview = await reviewModel.findOne({
      user: userId,
      task: task,
    });
    if (!findReview) {
      return res.status(404).json({
        status: false,
        message: "Your Are Not Review This Task, Review Not Found",
      });
    }

    if (Date.now() > findReview?.reviewEditExpire) {
      return res.status(404).json({
        status: false,
        message: "Review Edit Time Expire",
      });
    }

    const editReview = await reviewModel.findByIdAndUpdate(
      findReview?._id,
      { $set: { rating: rating, caption: caption } },
      { new: true }
    );
    const findAllUserReview = await reviewModel.aggregate([
      { $match: { taskUser: findReview.taskUser } },
      {
        $group: {
          _id: "$userId",
          averageRating: { $avg: "$rating" } // Assuming "rating" is the field storing ratings
        }
      }
    ])
    await userModel.findOneAndUpdate({ _id: findReview.taskUser }, { rating: findAllUserReview[0]?.averageRating })
    res.status(200).json({
      status: true,
      message: "Review Edit Successfully",
      data: editReview,
    });
  } catch (error) {
    console.log("createReview--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.findUserAllReview = async (req, res, next) => {
  try {
    // #swagger.tags = ['Review']
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false
    /*  #swagger.parameters['page'] = {
            in: 'query',
            type: 'string',
            required: false
    } */
    /*  #swagger.parameters['limit'] = {
            in: 'query',
            type: 'string',
            required: false
    } */
    /*  #swagger.parameters['userId'] = {
            in: 'query',
            type: 'string',
            required: true
    } */

    const userId = req.query.userId;
    await findUserById(userId, res);

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;

    const skip = (page - 1) * limit;

    const allReview = await this.findUserReviews(userId, skip, limit);

    res.status(200).json({
      status: true,
      message: "User all review retrive successfully",
      data: allReview?.reviews,
      totalReview: allReview?.totalReview,
      rating: allReview?.rating,
    });
  } catch (error) {
    console.log("findUserAllReview--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

/* ----------- functions ------------ */
exports.findExistReview = async (req, res, next) => {
  try {
    const taskId = req.query.taskId;

    // 1. Find the task
    const task = await taskModel.findById(taskId);
    if (!task) {
      return res.status(404).json({ status: false, message: "Task not found" });
    }

    // 2. Find all reviews for this task
    const reviews = await reviewModel.find({ task: taskId });

    // 3. Separate reviews
    const creatorReview = reviews.filter(r => r.user.toString() === task.userId.toString());
    const completerReview = reviews.filter(r => r.user.toString() === task.task_assign_user?.toString());

    // 4. Return both
    return res.status(200).json({
      status: true,
      message: "Reviews divided by creator and completer",
      data: {
        creatorReview,
        completerReview
      }
    });
  } catch (error) {
    console.log("findExistReview--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.findUserReviews = async (userId, skip, limit) => {
  const findReview = await reviewModel
    .find({ taskUser: userId })
    .select("taskUser")
    .populate({ path: "user task", select: "name profileImage title description rating" })
    .skip(skip)
    .limit(limit);

  const ratingSum = findReview?.reduce((a, b) => a + b.rating, 0);
  const reviewAvg = ratingSum / findReview?.length;

  return {
    status: true,
    reviews: findReview,
    rating: parseFloat(reviewAvg.toFixed(1)) || 0,
    totalReview: findReview?.length || 0,
  };
};

// Utility function to check if a review exists for a user and task
exports.checkExistReview = async (userId, taskId) => {
  return await reviewModel.findOne({ user: userId, task: taskId });
};

exports.findUsersWhoReviewedMe = async (req, res, next) => {
  try {
    // #swagger.tags = ['Review']
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false
    /*  #swagger.parameters['page'] = {
            in: 'query',
            type: 'string',
            required: false
    } */
    /*  #swagger.parameters['limit'] = {
            in: 'query',
            type: 'string',
            required: false
    } */
    /*  #swagger.parameters['userId'] = {
            in: 'query',
            type: 'string',
            required: true
    } */

    const userId = req.query.userId;
    if (!userId) {
      return res.status(400).json({ status: false, message: "userId is required" });
    }
    
    await findUserById(userId, res);

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Find all reviews where the given user is the taskUser (the one being reviewed)
    // AND exclude reviews where the user themselves gave the review
    const reviews = await reviewModel
      .find({ 
        taskUser: userId,
        user: { $ne: userId } // Exclude reviews given by the user themselves
      })
      .populate({
        path: 'user',
        select: 'name profileImage email profession bio rating'
      })
      .populate({
        path: 'task',
        select: 'title description'
      })
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    // Get total count for pagination (excluding user's own reviews)
    const totalReviews = await reviewModel.countDocuments({ 
      taskUser: userId,
      user: { $ne: userId }
    });

    // Calculate average rating
    const ratingSum = reviews.reduce((sum, review) => sum + review.rating, 0);
    const averageRating = reviews.length > 0 ? parseFloat((ratingSum / reviews.length).toFixed(1)) : 0;

    // Extract unique users who reviewed (excluding the user being reviewed)
    const uniqueReviewers = reviews.map(review => ({
      reviewer: review.user,
      review: {
        _id: review._id,
        rating: review.rating,
        caption: review.caption,
        task: review.task,
        createdAt: review.createdAt
      }
    }));

    res.status(200).json({
      status: true,
      message: "Users who reviewed this user retrieved successfully",
      data: {
        reviewers: uniqueReviewers,
        totalReviewers: uniqueReviewers.length,
        totalReviews: totalReviews,
        averageRating: averageRating,
        pagination: {
          page: page,
          limit: limit,
          totalPages: Math.ceil(totalReviews / limit),
          totalItems: totalReviews
        }
      }
    });
  } catch (error) {
    console.log("findUsersWhoReviewedMe--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};
