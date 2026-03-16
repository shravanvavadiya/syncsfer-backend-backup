const taskModel = require("../models/taskModel");
const userModel = require("../models/userModel");
const subCategoryModel = require("../models/subCategoryModel");
const categoryModel = require("../models/categoryModel");
const notInterestedModel = require("../models/notIntrestedModel");
const { findUserById } = require("./userControllers");
const Joi = require("../service/joiValidation");
const { default: mongoose } = require("mongoose");
const { search } = require("../routes/taskRoutes");
const taskRequestModel = require("../models/taskRequestModel");
const chatModel = require("../models/chatModel");
const moment = require("moment");
const groupMessageModel = require("../models/groupMessageModel");
const creditModel = require("../models/creditModel");
const creditHistoryModel = require("../models/creditHistoryModel");
const {
  sendTaskNotification,
  NOTIFICATION_TYPES,
} = require("../service/notificarionservice");
exports.taskCreate = async (req, res, next) => {
  try {
    console.log("1111111111111111111111111111111111");

    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    /* #swagger.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        $ref: "#/components/schemas/createTask"
                    }  
                }
            }
        } 
    */

    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);

    const {
      title,
      description,
      type,
      credit_hours,
      schedule_time,
      location,
      skills,
      taskType,
      receiver,
    } = req.body;

    // Credit verification logic
    let userCredits = await creditModel.findOne({ userId });

    // Check if user has enough credits for the task
    const requiredCredits = +credit_hours;

    // If user doesn't have credit record, they need to purchase credits
    if (!userCredits) {
      return res.status(400).json({
        status: false,
        message: "No credit account found",
        error: `You need to purchase credits to create tasks. This task requires ${requiredCredits} credits.`,
        data: {
          availableCredits: 0,
          requiredCredits,
          deficit: requiredCredits,
          creditPurchaseUrl: "/credits/checkout",
        },
      });
    }

    const availableCredits = userCredits.availableCredits;

    console.log(
      `User has ${availableCredits} credits, task requires ${requiredCredits} credits`
    );

    if (availableCredits < requiredCredits) {
      return res.status(400).json({
        status: false,
        message: "Insufficient credits to create this task",
        error: `You have ${availableCredits} credits available, but this task requires ${requiredCredits} credits. Please purchase more credits to continue.`,
        data: {
          availableCredits,
          requiredCredits,
          deficit: requiredCredits - availableCredits,
          creditPurchaseUrl: "/credits/checkout",
        },
      });
    }

    // const validateData = await Joi.taskCreate.validateAsync(req.body);

    // console.log("Skills===>", skills?.split(","));
    // const allSkills = skills?.split(",");
    const findSkills = await subCategoryModel.find({
      _id: { $in: skills },
    });
    const skillIds = findSkills.map((val) => val._id.toString());
    console.log("skillIds===>", skillIds);

    console.log("req.body===>", req.body);
    const createTask = await taskModel.create({
      userId: userDetails?._id,
      title: title,
      description: description,
      type: type,
      taskType,
      credit_hours: +credit_hours,
      schedule_time: schedule_time,
      location: location,
      skills: skillIds,
    });

    // Deduct credits from user's account
    userCredits.spentCredits += requiredCredits;
    userCredits.availableCredits -= requiredCredits;
    await userCredits.save();

    // Create credit history record for the spent credits
    const creditHistory = new creditHistoryModel({
      userId,
      type: "SPENT",
      amount: requiredCredits,
      description: `Credits spent for creating task: ${title}`,
      taskId: createTask._id,
      balanceAfter: userCredits.availableCredits,
    });
    await creditHistory.save();

    const taskData = await taskModel
      .findById(createTask?._id)
      .populate("skills");
    // await sendTaskNotification(
    //   userDetails._id,
    //   NOTIFICATION_TYPES.TASK_CREATED,
    //   taskData,
    //   userDetails
    // );
    if (taskType === "chat") {
      const createTaskRequest = await taskRequestModel.create({
        task: createTask._id,
        user: userId,
        toUser: receiver,
      });
      const input = {
        fromUser: userId,
        toUser: receiver,
        message: "",
        type: "task",
        reqId: createTaskRequest._id,
        isFromRead: true,
      };
      await chatModel.create(input);
    }
    res.status(200).json({
      status: true,
      message: "User Task Create Successfully",
      data: taskData,
      creditInfo: {
        creditsSpent: requiredCredits,
        remainingCredits: userCredits.availableCredits,
        totalCredits: userCredits.totalCredits,
      },
    });
  } catch (error) {
    console.log("taskCreate--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.myTaskList = async (req, res, next) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */

    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);

    // const scheduleTimesQuery = await this.scheduleTimesGetLocalFormate()

    const userTasks = await taskModel.aggregate([
      {
        $match: {
          userId: userDetails?._id,
        },
      },
      {
        $lookup: {
          from: "subcategories",
          localField: "skills",
          foreignField: "_id",
          as: "skills",
        },
      },
      // ...scheduleTimesQuery,
      // { $unset: ["scheduleTimeSet", "schedule_time", "__v"] },
    ]);

    res.status(200).json({
      status: true,
      message: "My Task List Retrive Successfully",
      data: userTasks,
    });
  } catch (error) {
    console.log("myTaskList--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.favoriteAndUnFavorite = async (req, res, next) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false
    /*  #swagger.parameters['taskId'] = {
            in: 'query',
            type: 'string',
            required: true
    } */

    const userId = req.user._id;
    const taskId = req.query.taskId;

    const userDetails = await findUserById(userId, res);
    if (!taskId) {
      res.status(404).json({ status: false, message: "Please select task" });
    }

    const findTask = await this.taskFindById(taskId, res);
    const checkUserfavoriteTask = await userModel.findOne({
      _id: userDetails?._id,
      favoriteTasks: findTask?._id,
    });
    var message;
    if (checkUserfavoriteTask) {
      await userModel.findOneAndUpdate(
        { _id: userDetails?._id },
        { $pull: { favoriteTasks: findTask?._id } },
        { new: true }
      );
      message = "Task Remove Favorite Successfully";
    } else {
      await userModel.findOneAndUpdate(
        { _id: userDetails?._id },
        { $push: { favoriteTasks: findTask?._id } },
        { new: true }
      );
      message = "Task Add Favorite Successfully";
    }

    res.status(200).json({
      status: true,
      message: message,
    });
  } catch (error) {
    console.log("favoriteAndUnFavorite--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};
// exports.userFavoriteTaskList = async (req, res, next) => {
//   try {
//     // #swagger.tags = ['Tasks']
//     // #swagger.autoBody = false
//     /* #swagger.security = [{
//           "bearerAuth": []
//     }] */
//     /*  #swagger.parameters['page'] = {
//              in: 'query',
//              type: 'string',
//              required: true
//      } */
//     /*  #swagger.parameters['limit'] = {
//             in: 'query',
//             type: 'string',
//             required: true
//     } */

//     const userId = req.user._id;
//     const { page, limit } = req.query;
//     const userDetails = await findUserById(userId, res);
//     const currentTime = moment().utc().valueOf()
//     // const scheduleTimesQuery = await this.scheduleTimesGetLocalFormate()

//     const queryArray = [
//       { $match: { _id: { $in: userDetails?.favoriteTasks }, "schedule_time.start_time": { $gt: currentTime } } },
//       {
//         $lookup: {
//           from: "subcategories",
//           localField: "skills",
//           foreignField: "_id",
//           as: "skills",
//         },
//       },
//       {
//         $lookup: {
//           from: "categories",
//           localField: "type",
//           foreignField: "_id",
//           as: "type",
//           pipeline: [{ $project: { subCategory: 0 } }]
//         },
//       },
//       { $unwind: "$type" },
//       {
//         $lookup: {
//           from: "users",
//           localField: "userId",
//           foreignField: "_id",
//           pipeline: [
//             {
//               $lookup: {
//                 from: "reviews",
//                 let: { userId: "$_id" },
//                 pipeline: [
//                   {
//                     $match: {
//                       $expr: {
//                         $eq: [{ $toObjectId: "$taskUser" }, "$$userId"]
//                       }
//                     }
//                   }
//                 ],
//                 as: "reviewData",
//               },
//             },
//             {
//               $addFields: {
//                 totalReview: { $size: "$reviewData" },
//                 isStarUser: { $in: ["$_id", userDetails?.starUser || []], },
//                 isMarkUnRead: { $in: ["$_id", userDetails?.markUnRead || []] },
//               }
//             },
//             {
//               $project: {
//                 name: 1,
//                 profileImage: 1,
//                 profession: 1,
//                 bio: 1,
//                 rating: 1,
//                 totalReview: 1,
//                 isMarkUnRead: 1,
//                 isStarUser: 1
//               },
//             },
//           ],
//           as: "user",
//         },
//       },
//       { $unwind: "$user" },
//       {
//         $lookup: {
//           from: "not-interesteds",
//           let: { taskId: { $toObjectId: "$_id" }, userId: { $toObjectId: `${userId}` } },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$task", "$$taskId"] },
//                     { $eq: ["$user", "$$userId"] },
//                   ],
//                 },
//               },
//             },
//             {
//               $project: {
//                 reason: 1,
//               },
//             },
//             {
//               $lookup: {
//                 from: "reasons",
//                 localField: "reason",
//                 foreignField: "_id",
//                 as: "reasonsData",
//               },

//             },
//             {
//               $unwind: { path: "$reasonsData", preserveNullAndEmptyArrays: true }
//             },
//           ],
//           as: "notinterestedData",
//         },
//       },
//       {
//         $addFields: {
//           isNotInterested: { $gt: [{ $size: "$notinterestedData" }, 0] }
//         }
//       },
//       {
//         $lookup: {
//           from: "taskrequests",
//           let: { taskId: { $toObjectId: "$_id" }, userId: { $toObjectId: `${userId}` } },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$task", "$$taskId"] },
//                     { $eq: ["$user", "$$userId"] },
//                     { $eq: ["$status", "pending"] },
//                   ],
//                 },
//               },
//             }
//           ],
//           as: "requestedTaskData",
//         },
//       },
//       {
//         $addFields: {
//           isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] }
//         }
//       },
//       {
//         $addFields: {
//           isFavorite: true
//         }
//       },
//       {
//         $unwind: { path: "$notinterestedData", preserveNullAndEmptyArrays: true }
//       },
//       {
//         $addFields: {
//           reason: "$notinterestedData.reasonsData" // Add only the 'title' field to root
//         }
//       },
//       {
//         $lookup: {
//           from: "reviews",
//           let: { task: "$_id" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: { $eq: ["$task", "$$task"] }
//               }
//             }
//           ],
//           as: "taskReviewData",
//         },
//       },
//       {
//         $addFields: {
//           totalTaskReview: { $size: "$taskReviewData" }
//         }
//       },
//       { $project: { notinterestedData: 0, taskReviewData: 0, requestedTaskData: 0 } }
//     ]

//     const [totalTask] = await taskModel.aggregate(queryArray).count("totalTask");
//     if (page && limit) {
//       queryArray.push({ $skip: (+page - 1) * +limit }, { $limit: +limit })
//     }
//     const favoriteTaskList = await taskModel.aggregate(queryArray);

//     res.status(200).json({
//       status: true,
//       message: "User Favorute Task List Retrive",
//       data: favoriteTaskList,
//       totalTask: totalTask?.totalTask || 0

//     });
//   } catch (error) {
//     console.log("taskList--error===>", error);
//     res.status(500).json({ status: false, error: error.message });
//   }
// };

exports.userFavoriteTaskList = async (req, res, next) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    /*  #swagger.parameters['page'] = {
             in: 'query',
             type: 'string',
             required: true
     } */
    /*  #swagger.parameters['limit'] = {
            in: 'query',
            type: 'string',
            required: true
    } */

    const userId = req.user._id;
    const { page, limit } = req.query;
    const userDetails = await findUserById(userId, res);
    const currentTime = moment().utc().valueOf();
    // const scheduleTimesQuery = await this.scheduleTimesGetLocalFormate()

    const queryArray = [
      {
        $match: {
          _id: { $in: userDetails?.favoriteTasks },
          "schedule_time.start_time": { $gt: currentTime },
        },
      },
      {
        $lookup: {
          from: "subcategories",
          localField: "skills",
          foreignField: "_id",
          as: "skills",
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "type",
          foreignField: "_id",
          as: "type",
          pipeline: [{ $project: { subCategory: 0 } }],
        },
      },
      { $unwind: "$type" },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "reviews",
                let: { userId: "$_id" },
                pipeline: [
                  {
                    $match: {
                      $expr: {
                        $and: [
                          { $eq: [{ $toObjectId: "$taskUser" }, "$$userId"] },
                          { $ne: [{ $toObjectId: "$user" }, "$$userId"] }, // Skip self-reviews
                        ],
                      },
                    },
                  },
                ],
                as: "reviewData",
              },
            },
            {
              $addFields: {
                totalReview: { $size: "$reviewData" },
                averageRating: {
                  $cond: [
                    { $gt: [{ $size: "$reviewData" }, 0] },
                    { $avg: "$reviewData.rating" },
                    null,
                  ],
                },
                isStarUser: { $in: ["$_id", userDetails?.starUser || []] },
                isMarkUnRead: { $in: ["$_id", userDetails?.markUnRead || []] },
              },
            },
            {
              $project: {
                name: 1,
                profileImage: 1,
                profession: 1,
                bio: 1,
                rating: 1,
                totalReview: 1,
                averageRating: 1,
                isMarkUnRead: 1,
                isStarUser: 1,
              },
            },
          ],
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $lookup: {
          from: "not-interesteds",
          let: {
            taskId: { $toObjectId: "$_id" },
            userId: { $toObjectId: `${userId}` },
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                  ],
                },
              },
            },
            {
              $project: {
                reason: 1,
              },
            },
            {
              $lookup: {
                from: "reasons",
                localField: "reason",
                foreignField: "_id",
                as: "reasonsData",
              },
            },
            {
              $unwind: {
                path: "$reasonsData",
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
          as: "notinterestedData",
        },
      },
      {
        $addFields: {
          isNotInterested: { $gt: [{ $size: "$notinterestedData" }, 0] },
        },
      },
      {
        $lookup: {
          from: "taskrequests",
          let: {
            taskId: { $toObjectId: "$_id" },
            userId: { $toObjectId: `${userId}` },
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                    { $eq: ["$status", "pending"] },
                  ],
                },
              },
            },
          ],
          as: "requestedTaskData",
        },
      },
      {
        $addFields: {
          isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] },
        },
      },
      {
        $addFields: {
          isFavorite: true,
        },
      },
      {
        $unwind: {
          path: "$notinterestedData",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          reason: "$notinterestedData.reasonsData", // Add only the 'title' field to root
        },
      },
      {
        $lookup: {
          from: "reviews",
          let: { task: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$task", "$$task"] },
              },
            },
          ],
          as: "taskReviewData",
        },
      },
      {
        $addFields: {
          totalTaskReview: { $size: "$taskReviewData" },
        },
      },
      {
        $project: {
          notinterestedData: 0,
          taskReviewData: 0,
          requestedTaskData: 0,
        },
      },
    ];

    const [totalTask] = await taskModel
      .aggregate(queryArray)
      .count("totalTask");
    if (page && limit) {
      queryArray.push({ $skip: (+page - 1) * +limit }, { $limit: +limit });
    }
    const favoriteTaskList = await taskModel.aggregate(queryArray);

    res.status(200).json({
      status: true,
      message: "User Favorute Task List Retrive",
      data: favoriteTaskList,
      totalTask: totalTask?.totalTask || 0,
    });
  } catch (error) {
    console.log("taskList--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

// exports.allTaskList = async (req, res) => {
//   try {
//     // #swagger.tags = ['Tasks']
//     // #swagger.autoBody = false
//     /* #swagger.security = [{
//           "bearerAuth": []
//     }] */
//     // #swagger.autoQuery = false

//     /* #swagger.requestBody = {
//         required: true,
//         content: {
//             "application/json": {
//                 schema: {
//                     type: "object",
//                     properties: {
//                         search: {
//                             type: "string",
//                             required: false
//                         },
//                         minHours: {
//                             type: "string",
//                             required: false
//                         },
//                         maxHours: {
//                             type: "string",
//                             required: false
//                         },
//                         taskType: {
//                             type: "string",
//                             required: false
//                         },
//                         sortBy: {
//                             type: "string",
//                             required: false
//                         },
//                         latitude: {
//                             type: "number",
//                             required: false
//                         },
//                         longitude: {
//                             type: "number",
//                             required: false
//                         },
//                         rating: {
//                             type: "number",
//                             required: false
//                         },
//                         skillType: {
//                             type: "array",
//                             items: {
//                                 type: "string"
//                             },
//                             required: false
//                         }
//                     }
//                 }
//             }
//         }
//     } */

//     /* #swagger.parameters['page'] = {
//           in: 'query',
//           type: 'string',
//           required: false
//     } */
//     /* #swagger.parameters['limit'] = {
//           in: 'query',
//           type: 'string',
//           required: false
//     } */

//     const userId = req.user._id;
//     const userDetails = await findUserById(userId, res);

//     // const skillName = req.query.skillName ?? "";
//     const page = parseInt(req.query.page) || 1;
//     const limit = parseInt(req.query.limit) || 10;
//     const {
//       search,
//       skillType,
//       minHours,
//       maxHours,
//       taskType,
//       rating,
//       sortBy,
//       latitude,
//       longitude
//     } = req.body;

//     const skip = (+page - 1) * +limit;

//     const userData = await userModel
//       .findById(userDetails?._id)
//       .populate("skills");

//     const userSkills = userData.skills.map((val) => val.name);
//     console.log("userSkills===>", userSkills);

//     const userArray = [
//       {

//         $lookup: {
//           from: "reviews",
//           let: { userId: "$_id" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $eq: [{ $toObjectId: "$taskUser" }, "$$userId"]
//                 }
//               }
//             }
//           ],
//           as: "reviewData",
//         },
//       },
//       {
//         $addFields: {
//           totalReview: { $size: "$reviewData" },
//           isStarUser: { $in: ["$_id", userDetails?.starUser || []] },
//           isMarkUnRead: { $in: ["$_id", userDetails?.markUnRead || []] },
//         }
//       },
//       {
//         $project: {
//           name: 1,
//           profileImage: 1,
//           profession: 1,
//           bio: 1,
//           rating: 1,
//           totalReview: 1,
//           location: 1,
//           isStarUser: 1,
//           isMarkUnRead: 1
//         },
//       },
//     ]
//     // if (latitude && longitude) {
//     //   const userCoordinate = [+longitude, +latitude]

//     //   userArray.unshift(
//     //     {
//     //       $geoNear: {
//     //         near: {
//     //           type: "Point",
//     //           coordinates: userCoordinate,
//     //         },
//     //         distanceField: "distance",
//     //         spherical: true,
//     //         minDistance: 0,
//     //       },
//     //     },
//     //     {
//     //       $addFields: {
//     //         distanceInKilometers: { $divide: ["$distance", 1000] }
//     //       }
//     //     },
//     //     {
//     //       $sort: { distance: 1 }
//     //     }
//     //   )
//     // }
//     const currentTime = moment().utc().valueOf()
//     console.log(currentTime, "============ currentTime ===========");

//     const query = [
//       { $match: { userId: { $nin: [userDetails._id] }, taskType: "home", task_assign: false, "schedule_time.start_time": { $gt: currentTime } } },
//       {
//         $lookup: {
//           from: "subcategories",
//           localField: "skills",
//           foreignField: "_id",
//           as: "skills",
//         },
//       },
//       {
//         $lookup: {
//           from: "categories",
//           localField: "type",
//           foreignField: "_id",
//           as: "type",
//           pipeline: [{ $project: { subCategory: 0 } }]
//         },
//       },
//       { $unwind: "$type" },
//       {
//         $lookup: {
//           from: "users",
//           localField: "userId",
//           foreignField: "_id",
//           pipeline: userArray,
//           as: "user",
//         },
//       },
//       { $unwind: "$user" },
//       ...(latitude && longitude
//         ? [
//           {
//             $set: {
//               userLongitude: { $arrayElemAt: ["$user.location.coordinates", 0] },
//               userLatitude: { $arrayElemAt: ["$user.location.coordinates", 1] },
//             }
//           },
//           {
//             $set: {
//               distance: {
//                 $sqrt: {
//                   $add: [
//                     { $pow: [{ $subtract: ["$userLongitude", +longitude] }, 2] },
//                     { $pow: [{ $subtract: ["$userLatitude", +latitude] }, 2] }
//                   ]
//                 }
//               }
//             }
//           },
//         ]
//         : []),
//       {
//         $lookup: {
//           from: "not-interesteds",
//           let: { taskId: { $toObjectId: "$_id" }, userId: { $toObjectId: `${userId}` } },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$task", "$$taskId"] },
//                     { $eq: ["$user", "$$userId"] },
//                   ],
//                 },
//               },
//             },
//             {
//               $project: {
//                 reason: 1,
//               },
//             },
//             {
//               $lookup: {
//                 from: "reasons",
//                 localField: "reason",
//                 foreignField: "_id",
//                 as: "reasonsData",
//               },

//             },
//             {
//               $unwind: { path: "$reasonsData", preserveNullAndEmptyArrays: true }
//             },
//           ],
//           as: "notinterestedData",
//         },
//       },
//       {
//         $addFields: {
//           isNotInterested: { $gt: [{ $size: "$notinterestedData" }, 0] }
//         }
//       },
//       {
//         $lookup: {
//           from: "taskrequests",
//           let: { taskId: { $toObjectId: "$_id" }, userId: { $toObjectId: `${userId}` } },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$task", "$$taskId"] },
//                     { $eq: ["$user", "$$userId"] },
//                     { $eq: ["$status", "pending"] },
//                   ],
//                 },
//               },
//             }
//           ],
//           as: "requestedTaskData",
//         },
//       },

//       {
//         $unwind: { path: "$notinterestedData", preserveNullAndEmptyArrays: true }
//       },
//       {
//         $addFields: {
//           isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] },
//           isFavorite: { $in: ["$_id", userData.favoriteTasks] },
//           reason: "$notinterestedData.reasonsData"
//         }
//       },
//       {
//         $lookup: {
//           from: "reviews",
//           let: { task: "$_id" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: { $eq: ["$task", "$$task"] }
//               }
//             }
//           ],
//           as: "taskReviewData",
//         },
//       },
//       {
//         $addFields: {
//           totalTaskReview: { $size: "$taskReviewData" }
//         }
//       },
//       // ...scheduleTimesQuery,

//     ];
//     if (search) {
//       query.push({ $match: { $or: [{ "type.name": RegExp(search, "i") }, { "skills.name": RegExp(search, "i") }, { title: RegExp(search, "i") }] } },)
//     }
//     query.push({ $sort: { createdAt: -1 } },
//       { $project: { notinterestedData: 0, taskReviewData: 0, requestedTaskData: 0 } })
//     //----- filter page data ----
//     const shortData = {};
//     if (sortBy == "new") {
//       // query.push({ $sort: { createdAt: -1 } });
//       shortData.createdAt = -1;
//     }
//     if (sortBy == "popular") {
//       // query.push({ $sort: { totalReview: -1 } });
//       shortData.totalTaskReview = -1;
//     }
//     if (sortBy == "mostSearch") {
//       // query.push({ $sort: { totalReview: -1 } });
//       shortData.searchCount = -1;
//     }
//     if (sortBy == "nearBy") {
//       shortData.distance = 1;
//     }

//     if (minHours && maxHours) {
//       query.push({
//         $match: {
//           credit_hours: { $gte: parseInt(minHours), $lte: parseInt(maxHours) },
//         },
//       });
//     }
//     if (taskType && taskType === 'online') {
//       query.push({ $match: { location: 'online' } });
//     }
//     if (taskType && taskType == 'virtually') {
//       query.push({ $match: { location: { $nin: ['online'] } } });
//     }

//     if (sortBy == "bestMatch" && skillType?.length === 0) {
//       query.unshift({ $match: { skills: { $in: userDetails.skills } } });
//     }
//     if (skillType?.length > 0 && sortBy !== "bestMatch") {
//       const newSkill = skillType.map((_data) => { return new mongoose.Types.ObjectId(_data) })
//       query.unshift({
//         $match: { skills: { $in: newSkill } },
//       });
//     }
//     if (skillType?.length > 0 && sortBy == "bestMatch") {
//       const newSkill = skillType.map((_data) => { return new mongoose.Types.ObjectId(_data) })
//       query.unshift({
//         $match: { skills: { $in: [...newSkill, ...userDetails.skills] } },
//       });
//     }
//     if (rating) {
//       query.push({
//         $match: { rating: { $gte: rating } },
//       });
//     }
//     if (sortBy && sortBy !== "bestMatch") {
//       query.push({ $sort: { ...shortData } });
//     }

//     const [totalTask] = await taskModel.aggregate(query).count("totalTask");
//     const taskList = await taskModel.aggregate([
//       ...query,
//       { $skip: +skip },
//       { $limit: +limit },
//     ]);

//     res.status(200).json({
//       status: true,
//       message: "Task list retrieve successfully",
//       data: taskList,
//       totalTask: totalTask?.totalTask || 0
//     });
//   } catch (error) {
//     console.log("allTaskList--error===>", error);
//     res.status(500).json({ status: false, error: error.message });
//   }
// };

exports.allTaskList = async (req, res) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false

    /* #swagger.requestBody = {
        required: true,
        content: {
            "application/json": {
                schema: {
                    type: "object",
                    properties: {
                        search: {
                            type: "string",
                            required: false
                        },
                        minHours: {
                            type: "string",
                            required: false
                        },
                        maxHours: {
                            type: "string",
                            required: false
                        },
                        taskType: {
                            type: "string",
                            required: false
                        },
                        sortBy: {
                            type: "string",
                            required: false
                        },
                        latitude: {
                            type: "number",
                            required: false
                        },
                        longitude: {
                            type: "number",
                            required: false
                        },
                        rating: {
                            type: "number",
                            required: false
                        },
                        skillType: {
                            type: "array",
                            items: {
                                type: "string"
                            },
                            required: false
                        }
                    }
                }
            }
        }
    } */

    /* #swagger.parameters['page'] = {
          in: 'query',
          type: 'string',
          required: false
    } */
    /* #swagger.parameters['limit'] = {
          in: 'query',
          type: 'string',
          required: false
    } */

    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);

    // const skillName = req.query.skillName ?? "";
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const {
      search,
      skillType,
      minHours,
      maxHours,
      taskType,
      rating,
      sortBy,
      latitude,
      longitude,
    } = req.body;

    const skip = (+page - 1) * +limit;

    const userData = await userModel
      .findById(userDetails?._id)
      .populate("skills");

    const userSkills = userData.skills.map((val) => val.name);
    console.log("userSkills===>", userSkills);

    const userArray = [
      {
        $lookup: {
          from: "reviews",
          let: { userId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: [{ $toObjectId: "$taskUser" }, "$$userId"] },
                    { $ne: [{ $toObjectId: "$user" }, "$$userId"] }, // Skip self-reviews
                  ],
                },
              },
            },
          ],
          as: "reviewData",
        },
      },
      {
        $addFields: {
          totalReview: { $size: "$reviewData" },
          averageRating: {
            $cond: [
              { $gt: [{ $size: "$reviewData" }, 0] },
              { $avg: "$reviewData.rating" },
              null,
            ],
          },
          isStarUser: { $in: ["$_id", userDetails?.starUser || []] },
          isMarkUnRead: { $in: ["$_id", userDetails?.markUnRead || []] },
        },
      },
      {
        $project: {
          name: 1,
          profileImage: 1,
          profession: 1,
          bio: 1,
          rating: 1,
          totalReview: 1,
          averageRating: 1,
          location: 1,
          isStarUser: 1,
          isMarkUnRead: 1,
        },
      },
    ];
    // if (latitude && longitude) {
    //   const userCoordinate = [+longitude, +latitude]

    //   userArray.unshift(
    //     {
    //       $geoNear: {
    //         near: {
    //           type: "Point",
    //           coordinates: userCoordinate,
    //         },
    //         distanceField: "distance",
    //         spherical: true,
    //         minDistance: 0,
    //       },
    //     },
    //     {
    //       $addFields: {
    //         distanceInKilometers: { $divide: ["$distance", 1000] }
    //       }
    //     },
    //     {
    //       $sort: { distance: 1 }
    //     }
    //   )
    // }
    const currentTime = moment().utc().valueOf();
    console.log(currentTime, "============ currentTime ===========");

    const query = [
      {
        $match: {
          userId: { $nin: [userDetails._id] },
          taskType: "home",
          task_assign: false,
          "schedule_time.start_time": { $gt: currentTime },
        },
      },
      {
        $lookup: {
          from: "subcategories",
          localField: "skills",
          foreignField: "_id",
          as: "skills",
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "type",
          foreignField: "_id",
          as: "type",
          pipeline: [{ $project: { subCategory: 0 } }],
        },
      },
      { $unwind: "$type" },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          pipeline: userArray,
          as: "user",
        },
      },
      { $unwind: "$user" },
      ...(latitude && longitude
        ? [
            {
              $set: {
                userLongitude: {
                  $arrayElemAt: ["$user.location.coordinates", 0],
                },
                userLatitude: {
                  $arrayElemAt: ["$user.location.coordinates", 1],
                },
              },
            },
            {
              $set: {
                distance: {
                  $sqrt: {
                    $add: [
                      {
                        $pow: [
                          { $subtract: ["$userLongitude", +longitude] },
                          2,
                        ],
                      },
                      {
                        $pow: [{ $subtract: ["$userLatitude", +latitude] }, 2],
                      },
                    ],
                  },
                },
              },
            },
          ]
        : []),
      {
        $lookup: {
          from: "not-interesteds",
          let: {
            taskId: { $toObjectId: "$_id" },
            userId: { $toObjectId: `${userId}` },
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                  ],
                },
              },
            },
            {
              $project: {
                reason: 1,
              },
            },
            {
              $lookup: {
                from: "reasons",
                localField: "reason",
                foreignField: "_id",
                as: "reasonsData",
              },
            },
            {
              $unwind: {
                path: "$reasonsData",
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
          as: "notinterestedData",
        },
      },
      {
        $addFields: {
          isNotInterested: { $gt: [{ $size: "$notinterestedData" }, 0] },
        },
      },
      {
        $lookup: {
          from: "taskrequests",
          let: {
            taskId: { $toObjectId: "$_id" },
            userId: { $toObjectId: `${userId}` },
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                    { $eq: ["$status", "pending"] },
                  ],
                },
              },
            },
          ],
          as: "requestedTaskData",
        },
      },

      {
        $unwind: {
          path: "$notinterestedData",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] },
          isFavorite: { $in: ["$_id", userData.favoriteTasks] },
          reason: "$notinterestedData.reasonsData",
        },
      },
      {
        $lookup: {
          from: "reviews",
          let: { taskId: "$_id", userId: new mongoose.Types.ObjectId(userId) },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                  ],
                },
              },
            },
          ],
          as: "taskReviewData",
        },
      },
      {
        $addFields: {
          totalTaskReview: { $size: "$taskReviewData" },
          averageRating: {
            $cond: [
              { $gt: [{ $size: "$taskReviewData" }, 0] },
              { $avg: "$taskReviewData.rating" },
              null,
            ],
          },
        },
      },

      {
        $addFields: {
          totalTaskReview: { $size: "$taskReviewData" },
        },
      },
      // ...scheduleTimesQuery,
    ];
    if (search) {
      query.push({
        $match: {
          $or: [
            { "type.name": RegExp(search, "i") },
            { "skills.name": RegExp(search, "i") },
            { title: RegExp(search, "i") },
          ],
        },
      });
    }
    query.push(
      { $sort: { createdAt: -1 } },
      {
        $project: {
          notinterestedData: 0,
          taskReviewData: 0,
          requestedTaskData: 0,
        },
      }
    );
    //----- filter page data ----
    const shortData = {};
    if (sortBy == "new") {
      // query.push({ $sort: { createdAt: -1 } });
      shortData.createdAt = -1;
    }
    if (sortBy == "popular") {
      // query.push({ $sort: { totalReview: -1 } });
      shortData.totalTaskReview = -1;
    }
    if (sortBy == "mostSearch") {
      // query.push({ $sort: { totalReview: -1 } });
      shortData.searchCount = -1;
    }
    if (sortBy == "nearBy") {
      shortData.distance = 1;
    }

    if (minHours && maxHours) {
      query.push({
        $match: {
          credit_hours: { $gte: parseInt(minHours), $lte: parseInt(maxHours) },
        },
      });
    }
    if (taskType && taskType === "online") {
      query.push({ $match: { location: "online" } });
    }
    if (taskType && taskType == "virtually") {
      query.push({ $match: { location: { $nin: ["online"] } } });
    }

    if (sortBy == "bestMatch" && skillType?.length === 0) {
      query.unshift({ $match: { skills: { $in: userDetails.skills } } });
    }
    if (skillType?.length > 0 && sortBy !== "bestMatch") {
      const newSkill = skillType.map((_data) => {
        return new mongoose.Types.ObjectId(_data);
      });
      query.unshift({
        $match: { skills: { $in: newSkill } },
      });
    }
    if (skillType?.length > 0 && sortBy == "bestMatch") {
      const newSkill = skillType.map((_data) => {
        return new mongoose.Types.ObjectId(_data);
      });
      query.unshift({
        $match: { skills: { $in: [...newSkill, ...userDetails.skills] } },
      });
    }
    if (rating) {
      query.push({
        $match: { rating: { $gte: rating } },
      });
    }
    if (sortBy && sortBy !== "bestMatch") {
      query.push({ $sort: { ...shortData } });
    }

    const [totalTask] = await taskModel.aggregate(query).count("totalTask");
    const taskList = await taskModel.aggregate([
      ...query,
      { $skip: +skip },
      { $limit: +limit },
    ]);

    res.status(200).json({
      status: true,
      message: "Task list retrieve successfully",
      data: taskList,
      totalTask: totalTask?.totalTask || 0,
    });
    console.log("taskList===>", taskList);
  } catch (error) {
    console.log("allTaskList--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

// exports.taskDetails = async (req, res) => {
//   try {
//     // #swagger.tags = ['Tasks']
//     // #swagger.autoBody = false
//     /* #swagger.security = [{
//           "bearerAuth": []
//     }] */
//     /*  #swagger.parameters['task'] = {
//              in: 'query',
//              type: 'string',
//              required: true
//      } */

//     const userId = req.user._id;
//     const { task } = req.query;
//     const currentUser = await findUserById(userId, res);

//     // const scheduleTimesQuery = await this.scheduleTimesGetLocalFormate()

//     const queryArray = [
//       { $match: { _id: new mongoose.Types.ObjectId(task) } },
//       {
//         $lookup: {
//           from: "subcategories",
//           localField: "skills",
//           foreignField: "_id",
//           as: "skills",
//         },
//       },
//       {
//         $lookup: {
//           from: "categories",
//           localField: "type",
//           foreignField: "_id",
//           as: "type",
//           pipeline: [{ $project: { subCategory: 0 } }]
//         },
//       },
//       { $unwind: "$type" },
//       {
//         $lookup: {
//           from: "users",
//           localField: "userId",
//           foreignField: "_id",
//           pipeline: [
//             {
//               $lookup: {
//                 from: "reviews",
//                 let: { userId: "$_id" },
//                 pipeline: [
//                   {
//                     $match: {
//                       $expr: {
//                         $and: [
//                           { $eq: [{ $toObjectId: "$taskUser" }, "$$userId"] },
//                           { $ne: [{ $toObjectId: "$user" }, "$$userId"] } // Skip self-reviews
//                         ]
//                       }
//                     }
//                   },
//                 ],
//                 as: "reviewData",
//               },
//             },
//             {
//               $addFields: {
//                 totalReview: { $size: "$reviewData" },
//                 averageRating: {
//                   $cond: [
//                     { $gt: [{ $size: "$reviewData" }, 0] },
//                     { $avg: "$reviewData.rating" },
//                     null
//                   ]
//                 },
//                 isStarUser: { $in: ["$_id", currentUser?.starUser || []] },
//                 isMarkUnRead: { $in: ["$_id", currentUser?.markUnRead || []] }
//               }
//             },
//             {
//               $project: {
//                 name: 1,
//                 profileImage: 1,
//                 profession: 1,
//                 bio: 1,
//                 rating: 1,
//                 totalReview: 1,
//                 averageRating: 1,
//                 isStarUser: 1,
//                 isMarkUnRead: 1,
//                 favoriteUsers: 1,
//                 favoriteTasks: 1
//               },
//             },
//           ],
//           as: "user",
//         },
//       },
//       { $unwind: "$user" },
//       {
//         $lookup: {
//           from: "not-interesteds",
//           let: { taskId: { $toObjectId: "$_id" }, userId: { $toObjectId: `${userId}` } },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$task", "$$taskId"] },
//                     { $eq: ["$user", "$$userId"] },
//                   ],
//                 },
//               },
//             },
//             {
//               $project: {
//                 reason: 1,
//               },
//             },
//             {
//               $lookup: {
//                 from: "reasons",
//                 localField: "reason",
//                 foreignField: "_id",
//                 as: "reasonsData",
//               },

//             },
//             {
//               $unwind: { path: "$reasonsData", preserveNullAndEmptyArrays: true }
//             },
//           ],
//           as: "notinterestedData",
//         },
//       },
//       {
//         $addFields: {
//           isNotInterested: { $gt: [{ $size: "$notinterestedData" }, 0] }
//         }
//       },
//       {
//         $lookup: {
//           from: "taskrequests",
//           let: { taskId: { $toObjectId: "$_id" }, userId: { $toObjectId: `${userId}` } },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$task", "$$taskId"] },
//                     { $eq: ["$user", "$$userId"] },
//                     { $eq: ["$status", "pending"] },
//                   ],
//                 },
//               },
//             }
//           ],
//           as: "requestedTaskData",
//         },
//       },
//       {
//         $addFields: {
//           isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] }
//         }
//       },
//       {
//         $addFields: {
//           isFavorite: { $in: [new mongoose.Types.ObjectId(task), currentUser.favoriteTasks || []] }
//         }
//       },
//       {
//         $unwind: { path: "$notinterestedData", preserveNullAndEmptyArrays: true }
//       },
//       {
//         $addFields: {
//           reason: "$notinterestedData.reasonsData" // Add only the 'title' field to root
//         }
//       },
//       {
//         $lookup: {
//           from: "reviews",
//           let: { taskId: "$_id", userId: new mongoose.Types.ObjectId(userId) },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$task", "$$taskId"] },
//                     { $eq: ["$user", "$$userId"] }
//                   ]
//                 }
//               }
//             }
//           ],
//           as: "taskReviewData"
//         }
//       },
//       {
//         $addFields: {
//           totalTaskReview: { $size: "$taskReviewData" },
//           averageRating: {
//             $cond: [
//               { $gt: [{ $size: "$taskReviewData" }, 0] },
//               { $avg: "$taskReviewData.rating" },
//               null
//             ]
//           }
//         }
//       },
//       { $project: { notinterestedData: 0, taskReviewData: 0, requestedTaskData: 0 } }
//     ]

//     const [taskDetails] = await taskModel.aggregate(queryArray);

//     res.status(200).json({
//       status: true,
//       message: "Task details retrieve successfully",
//       data: taskDetails
//     });
//   } catch (error) {
//     console.log("taskList--error===>", error);
//     res.status(500).json({ status: false, error: error.message });
//   }
// };

exports.taskDetails = async (req, res) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    /*  #swagger.parameters['task'] = {
             in: 'query',
             type: 'string',
             required: true
     } */

    const userId = req.user._id;
    const { task } = req.query;
    const currentUser = await findUserById(userId, res);

    // const scheduleTimesQuery = await this.scheduleTimesGetLocalFormate()

    const queryArray = [
      { $match: { _id: new mongoose.Types.ObjectId(task) } },
      {
        $lookup: {
          from: "subcategories",
          localField: "skills",
          foreignField: "_id",
          as: "skills",
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "type",
          foreignField: "_id",
          as: "type",
          pipeline: [{ $project: { subCategory: 0 } }],
        },
      },
      { $unwind: "$type" },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "reviews",
                let: { userId: "$_id" },
                pipeline: [
                  {
                    $match: {
                      $expr: {
                        $and: [
                          { $eq: [{ $toObjectId: "$taskUser" }, "$$userId"] },
                          { $ne: [{ $toObjectId: "$user" }, "$$userId"] }, // Skip self-reviews
                        ],
                      },
                    },
                  },
                ],
                as: "reviewData",
              },
            },
            {
              $addFields: {
                totalReview: { $size: "$reviewData" },
                averageRating: {
                  $cond: [
                    { $gt: [{ $size: "$reviewData" }, 0] },
                    { $avg: "$reviewData.rating" },
                    null,
                  ],
                },
                isStarUser: { $in: ["$_id", currentUser?.starUser || []] },
                isMarkUnRead: { $in: ["$_id", currentUser?.markUnRead || []] },
              },
            },
            {
              $project: {
                name: 1,
                profileImage: 1,
                profession: 1,
                bio: 1,
                rating: 1,
                totalReview: 1,
                averageRating: 1,
                isStarUser: 1,
                isMarkUnRead: 1,
                favoriteUsers: 1,
                favoriteTasks: 1,
              },
            },
          ],
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $lookup: {
          from: "not-interesteds",
          let: {
            taskId: { $toObjectId: "$_id" },
            userId: { $toObjectId: `${userId}` },
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                  ],
                },
              },
            },
            {
              $project: {
                reason: 1,
              },
            },
            {
              $lookup: {
                from: "reasons",
                localField: "reason",
                foreignField: "_id",
                as: "reasonsData",
              },
            },
            {
              $unwind: {
                path: "$reasonsData",
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
          as: "notinterestedData",
        },
      },
      {
        $addFields: {
          isNotInterested: { $gt: [{ $size: "$notinterestedData" }, 0] },
        },
      },
      {
        $lookup: {
          from: "taskrequests",
          let: {
            taskId: { $toObjectId: "$_id" },
            userId: { $toObjectId: `${userId}` },
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                    { $eq: ["$status", "pending"] },
                  ],
                },
              },
            },
          ],
          as: "requestedTaskData",
        },
      },
      {
        $addFields: {
          isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] },
        },
      },
      {
        $addFields: {
          isFavorite: {
            $in: [
              new mongoose.Types.ObjectId(task),
              currentUser.favoriteTasks || [],
            ],
          },
        },
      },
      {
        $unwind: {
          path: "$notinterestedData",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          reason: "$notinterestedData.reasonsData", // Add only the 'title' field to root
        },
      },
      // --- Assigned User Lookup ---
      {
        $lookup: {
          from: "taskrequests",
          let: { taskId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    {
                      $in: [
                        "$status",
                        [
                          "accept",
                          "complete",
                          "cancelRequest",
                          "completeRequest",
                          "cancel",
                          "reject",
                        ],
                      ],
                    },
                  ],
                },
              },
            },
            { $sort: { createdAt: -1 } },
            { $limit: 1 },
            // Lookup assigned user (either user or toUser)
            {
              $lookup: {
                from: "users",
                localField: "user",
                foreignField: "_id",
                as: "assignedUserFromUser",
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "toUser",
                foreignField: "_id",
                as: "assignedUserFromToUser",
              },
            },
            {
              $unwind: {
                path: "$assignedUserFromUser",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $unwind: {
                path: "$assignedUserFromToUser",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $addFields: {
                assignedUser: {
                  $cond: [
                    { $eq: ["$taskType", "chat"] },
                    "$assignedUserFromToUser",
                    "$assignedUserFromUser",
                  ],
                },
              },
            },
            {
              $project: {
                assignedUser: 1,
                status: 1,
                _id: 1,
                images: 1,
                descriptionByUser: 1,
                descriptionByToUser: 1,
              },
            },
          ],
          as: "taskRequest",
        },
      },
      // --- End Assigned User Lookup ---
      {
        $lookup: {
          from: "reviews",
          let: { taskId: "$_id", userId: new mongoose.Types.ObjectId(userId) },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                  ],
                },
              },
            },
          ],
          as: "taskReviewData",
        },
      },
      {
        $addFields: {
          totalTaskReview: { $size: "$taskReviewData" },
          averageRating: {
            $cond: [
              { $gt: [{ $size: "$taskReviewData" }, 0] },
              { $avg: "$taskReviewData.rating" },
              null,
            ],
          },
        },
      },
      {
        $addFields: {
          // For chat tasks, use toUser; for home tasks, use user
          // Show assigned user for all statuses except pending
          assignedUser: {
            $cond: {
              if: { $eq: ["$status", "pending"] },
              then: null, // No assigned user for pending tasks
              else: {
                $cond: {
                  if: { $eq: ["$taskType", "chat"] }, // For chat tasks, use toUser
                  then: {
                    $arrayElemAt: ["$taskRequest.assignedUser", 0],
                  },
                  else: {
                    $arrayElemAt: ["$taskRequest.assignedUser", 0],
                  }, // For home tasks, use user
                },
              },
            },
          },
          taskImages: { $arrayElemAt: ["$taskRequest.images", 0] },
          requestId: { $arrayElemAt: ["$taskRequest._id", 0] },
          // For chat tasks, always use status from taskRequest, for home tasks use task status if no taskRequest
          // Get the latest status from taskRequest array (last element)
          currentStatus: {
            $cond: {
              if: { $eq: ["$taskType", "chat"] },
              then: {
                $let: {
                  vars: {
                    latestRequest: { $arrayElemAt: ["$taskRequest", -1] }, // Get the last/most recent taskRequest
                  },
                  in: "$$latestRequest.status",
                },
              }, // Always use taskRequest status for chat
              else: {
                $let: {
                  vars: {
                    latestRequest: { $arrayElemAt: ["$taskRequest", -1] }, // Get the last/most recent taskRequest
                  },
                  in: { $ifNull: ["$$latestRequest.status", "$status"] },
                },
              }, // For home tasks, fallback to task status
            },
          },
          descriptionByUser: {
            $arrayElemAt: ["$taskRequest.descriptionByUser", 0],
          },
          descriptionByToUser: {
            $arrayElemAt: ["$taskRequest.descriptionByToUser", 0],
          },
        },
      },
      {
        $project: {
          notinterestedData: 0,
          taskReviewData: 0,
          requestedTaskData: 0,
          taskRequest: 0,
        },
      },
    ];

    const [taskDetails] = await taskModel.aggregate(queryArray);

    res.status(200).json({
      status: true,
      message: "Task details retrieve successfully",
      data: taskDetails,
    });
  } catch (error) {
    console.log("taskList--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.topSearchTask = async (req, res, next) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */

    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);

    const userData = await userModel
      .findById(userDetails?._id)
      .populate("skills");
    const currentTime = moment().utc().valueOf();
    const userSkills = userData.skills.map((val) => val.name);
    console.log("userSkills===>", userSkills);
    const userArray = [
      {
        $lookup: {
          from: "reviews",
          let: { userId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: [{ $toObjectId: "$taskUser" }, "$$userId"],
                },
              },
            },
          ],
          as: "reviewData",
        },
      },
      {
        $addFields: {
          totalReview: { $size: "$reviewData" },
          isStarUser: { $in: ["$_id", userDetails?.starUser || []] },
          isMarkUnRead: { $in: ["$_id", userDetails?.markUnRead || []] },
        },
      },
      {
        $project: {
          name: 1,
          profileImage: 1,
          profession: 1,
          bio: 1,
          rating: 1,
          totalReview: 1,
          isMarkUnRead: 1,
          isStarUser: 1,
        },
      },
    ];
    // const query = [
    //   {
    //     $match: { userId: { $nin: [userDetails._id] } }
    //   },
    //   {
    //     $lookup: {
    //       from: "subcategories",
    //       localField: "skills",
    //       foreignField: "_id",
    //       as: "skills",
    //     },
    //   },
    //   {
    //     $lookup: {
    //       from: "categories",
    //       localField: "type",
    //       foreignField: "_id",
    //       as: "type",
    //       pipeline: [{ $project: { subCategory: 0 } }],
    //     },
    //   },
    //   { $unwind: { path: "$type", preserveNullAndEmptyArrays: true } },
    //   {
    //     $lookup: {
    //       from: "users",
    //       localField: "userId",
    //       foreignField: "_id",
    //       as: "user",
    //       pipeline: [
    //         {
    //           $lookup: {
    //             from: "reviews",
    //             let: { userId: "$_id" },
    //             pipeline: [
    //               {
    //                 $match: {
    //                   $expr: { $eq: ["$taskUser", "$$userId"] }
    //                 }
    //               }
    //             ],
    //             as: "reviewData",
    //           },
    //         },
    //         {
    //           $addFields: {
    //             totalReview: { $size: "$reviewData" }
    //           }
    //         },
    //         {
    //           $project: {
    //             name: 1,
    //             profileImage: 1,
    //             profession: 1,
    //             bio: 1,
    //             rating: 1,
    //             totalReview: 1
    //           },
    //         },
    //       ],
    //     },
    //   },
    //   { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
    //   {
    //     $lookup: {
    //       from: "not-interesteds",
    //       let: { taskId: "$_id", userId: { $toObjectId: userId } },
    //       pipeline: [
    //         {
    //           $match: {
    //             $expr: {
    //               $and: [
    //                 { $eq: ["$task", "$$taskId"] },
    //                 { $eq: ["$user", "$$userId"] },
    //               ],
    //             },
    //           },
    //         },
    //         {
    //           $lookup: {
    //             from: "reasons",
    //             localField: "reason",
    //             foreignField: "_id",
    //             as: "reasonsData",
    //           },
    //         },
    //         {
    //           $unwind: { path: "$reasonsData", preserveNullAndEmptyArrays: true }
    //         },
    //         {
    //           $project: { reason: "$reasonsData.title" }
    //         },
    //       ],
    //       as: "notinterestedData",
    //     },
    //   },
    //   {
    //     $addFields: {
    //       isNotInterested: { $gt: [{ $size: "$notinterestedData" }, 0] },
    //       reason: { $arrayElemAt: ["$notinterestedData.reason", 0] },
    //       isFavorite: { $in: ["$_id", userData.favoriteTasks] },
    //     }
    //   },
    //   {
    //     $sort: { searchCount: -1 }
    //   },
    //   {
    //     $project: {
    //       notinterestedData: 0,
    //       subcategories: 0
    //     }
    //   },
    //   {
    //     $limit: 5
    //   }
    // ];
    const query = [
      {
        $match: {
          userId: { $nin: [userDetails._id] },
          taskType: "home",
          "schedule_time.start_time": { $gt: currentTime },
        },
      },
      {
        $lookup: {
          from: "subcategories",
          localField: "skills",
          foreignField: "_id",
          as: "skills",
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "type",
          foreignField: "_id",
          as: "type",
          pipeline: [{ $project: { subCategory: 0 } }],
        },
      },
      { $unwind: "$type" },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          pipeline: userArray,
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $lookup: {
          from: "not-interesteds",
          let: {
            taskId: { $toObjectId: "$_id" },
            userId: { $toObjectId: `${userId}` },
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                  ],
                },
              },
            },
            {
              $project: {
                reason: 1,
              },
            },
            {
              $lookup: {
                from: "reasons",
                localField: "reason",
                foreignField: "_id",
                as: "reasonsData",
              },
            },
            {
              $unwind: {
                path: "$reasonsData",
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
          as: "notinterestedData",
        },
      },
      {
        $addFields: {
          isNotInterested: { $gt: [{ $size: "$notinterestedData" }, 0] },
        },
      },
      {
        $lookup: {
          from: "taskrequests",
          let: {
            taskId: { $toObjectId: "$_id" },
            userId: { $toObjectId: `${userId}` },
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                    { $eq: ["$status", "pending"] },
                  ],
                },
              },
            },
          ],
          as: "requestedTaskData",
        },
      },
      {
        $addFields: {
          isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] },
        },
      },
      {
        $addFields: {
          isFavorite: { $in: ["$_id", userData.favoriteTasks] },
        },
      },
      {
        $unwind: {
          path: "$notinterestedData",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          reason: "$notinterestedData.reasonsData", // Add only the 'title' field to root
        },
      },
      {
        $lookup: {
          from: "reviews",
          let: { task: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$task", "$$task"] },
              },
            },
          ],
          as: "taskReviewData",
        },
      },
      {
        $addFields: {
          totalTaskReview: { $size: "$taskReviewData" },
        },
      },
      {
        $sort: { searchCount: -1 },
      },
      {
        $project: {
          notinterestedData: 0,
          subcategories: 0,
          taskReviewData: 0,
          requestedTaskData: 0,
        },
      },
      {
        $limit: 5,
      },
    ];

    //----- filter page data ----

    const taskList = await taskModel.aggregate(query);

    const findCategory = await categoryModel
      .find({})
      .select("-subCategory")
      .sort({ searchCount: -1 })
      .limit(5);
    res.status(200).json({
      status: true,
      message: "Task list retrieve successfully",
      data: { topTask: taskList, topCategory: findCategory },
    });
  } catch (error) {
    console.log("allTaskList--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.unLikeAndLike = async (req, res, next) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false
    /* #swagger.requestBody = {
       required: true,
       content: {
           "application/json": {
               schema: {
                   type: "object",
                   properties: {
                       taskId: {
                           type: "string",
                           required: true
                       },
                       reasonId: {
                           type: "string",
                           required: true
                       },
                       isRemove: {
                           type: "boolean",
                           required: true
                       },
                   }
               }
           }
       }
   } */

    const userId = req.user._id;
    const taskId = req.body.taskId;
    const reason = req.body.reasonId;
    const isRemove = req.body.isRemove;

    const userDetails = await findUserById(userId, res);
    if (!taskId) {
      res.status(404).json({ status: false, message: "Please select task" });
    }

    const findTask = await this.taskFindById(taskId, res);
    const checkUserfavoriteTask = await userModel.findOne({
      _id: userDetails?._id,
      notIntrested: findTask?._id,
    });
    var message;
    console.log("isRemove ========>   ", typeof isRemove);
    console.log("checkUserfavoriteTask ========>   ", checkUserfavoriteTask);

    if (checkUserfavoriteTask && isRemove) {
      console.log("11111111111111111");

      await userModel.findOneAndUpdate(
        { _id: userDetails?._id },
        { $pull: { notIntrested: findTask?._id } },
        { new: true }
      );
      message = "Remove task from not interested";
      await notInterestedModel.findOneAndDelete({
        task: findTask?._id,
        user: userDetails?._id,
      });
    } else {
      if (!checkUserfavoriteTask) {
        console.log("22222222222222222222222");

        await userModel.findOneAndUpdate(
          { _id: userDetails?._id },
          { $push: { notIntrested: findTask?._id } },
          { new: true }
        );
      }
      console.log("333333333333333");
      console.log(reason, "========= reason ==========");

      await notInterestedModel.findOneAndUpdate(
        {
          task: findTask?._id,
          user: userDetails?._id,
        },
        {
          task: findTask?._id,
          user: userDetails?._id,
          reason,
        },
        { new: true, upsert: true }
      );

      message = "Add task in not interested";
    }

    res.status(200).json({
      status: true,
      message: message,
    });
  } catch (error) {
    console.log("unLikeAndLike--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.updateSearchCount = async (req, res) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false

    /* #swagger.parameters['task'] = {
          in: 'query',
          type: 'string',
          required: false
    } */
    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);

    const { task } = req.query;
    const updateTaskCount = await taskModel.findOneAndUpdate(
      { _id: task },
      { $inc: { searchCount: 1 } },
      { new: true }
    );
    await categoryModel.findOneAndUpdate(
      { _id: updateTaskCount.type },
      { $inc: { searchCount: 1 } },
      { new: true }
    );

    res.status(200).json({
      status: true,
      message: "Search count update successfully",
    });
  } catch (error) {
    console.log("updateSearchCount--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.requestTask = async (req, res) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false

    /* #swagger.requestBody = {
           required: true,
           content: {
             "application/json": {
               schema: {
                 type: "object",
                 properties: {
                   task: { type: "string" },
                   receiver: { type: "string" }
                 },
               },
             },
           },
         } 
     */
    const userId = req.user._id;
    const { task, receiver } = req.body;
    const getAssignTask = await taskModel.findOne({
      _id: task,
      task_assign: true,
    });
    if (getAssignTask) {
      return res.status(400).json({
        status: false,
        message: "This task is already assigned",
      });
    }
    const checkTaskRequest = await taskRequestModel.findOne({
      task,
      user: userId,
      status: "pending",
    });
    if (checkTaskRequest) {
      return res.status(400).json({
        status: false,
        message: "You already requested this task",
      });
    }
    console.log(task, "===== task ========");

    // const createTaskRequest = await taskRequestModel.create({ task, user: userId, toUser: receiver })
    const createTaskRequest = await taskRequestModel.findOneAndUpdate(
      { task, user: userId, toUser: receiver },
      { task, user: userId, toUser: receiver, status: "pending" },
      { new: true, upsert: true }
    );
    if (!createTaskRequest) {
      return res.status(400).json({
        status: false,
        message: "Task request not created",
      });
    }
    const taskObj = await taskModel.findById(task);
    const taskOwner = await userModel.findById(taskObj.userId);
    const requester = await userModel.findById(userId);
    console.log(taskObj, "========= taskObj ==========");
    await sendTaskNotification(
      taskOwner._id,
      NOTIFICATION_TYPES.TASK_REQUESTED,
      taskObj,
      requester,
      'chat',
      taskOwner._id
    );
    

    const input = {
      fromUser: userId,
      toUser: receiver,
      message: "",
      type: "task",
      reqId: createTaskRequest._id,
      isFromRead: true,
    };
    const checkChat = await chatModel.findOne({
      fromUser: userId,
      toUser: receiver,
      type: "task",
      reqId: createTaskRequest._id,
    });
    if (!checkChat) {
      await chatModel.create(input);
    }
    await taskModel.findOneAndUpdate(
      { _id: task },
      { status: "pending" },
      { new: true }
    );
    return res.status(200).json({
      status: true,
      message: "Task request created successfully",
    });
  } catch (error) {
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.updateTaskRequest = async (req, res) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false

    /* #swagger.requestBody = {
           required: true,
           content: {
             "application/json": {
               schema: {
                 type: "object",
                 properties: {
                   requestId: { type: "string" },
                   status: { type: "string" }
                 },
               },
             },
           },
         } 
     */

    const userId = req.user._id;
    const { requestId, status } = req.body;

    const getRequestedTask = await taskRequestModel.findOne({ _id: requestId });
    const getTaskDetails = await taskModel.findOne({
      _id: getRequestedTask.task,
    });
    if (!getRequestedTask) {
      return res.status(400).json({
        status: false,
        message: "Task request not found",
      });
    }
    if (status === "accept" && getTaskDetails?.status === "cancel") {
      return res.status(400).json({
        status: false,
        message: "Task is already cancelled",
      });
    }

    const getAssignRequestedTask = await taskRequestModel.findOne({
      task: getRequestedTask.task,
      status: "accept",
    });
    if (getAssignRequestedTask || getTaskDetails?.task_assign) {
      return res.status(400).json({
        status: false,
        message: "This task is already assigned.",
      });
    }
    const updateTaskRequest = await taskRequestModel.findOneAndUpdate(
      { _id: requestId },
      { status },
      { new: true }
    );
    if (!updateTaskRequest) {
      return res.status(400).json({
        status: false,
        message: "Task request not updated",
      });
    }

    // Handle specific status transitions
    if (status === "accept") {
      const assignUserId =
        getTaskDetails?.userId?.toString() ===
        getRequestedTask?.user?.toString()
          ? getRequestedTask?.toUser
          : getRequestedTask?.user;
      await taskModel.findOneAndUpdate(
        { _id: getRequestedTask.task },
        { task_assign: true, task_assign_user: assignUserId, status: "accept" },
        { new: true }
      );
      
      // Get task owner for notification
      const taskOwner = await userModel.findById(getTaskDetails.userId);
      
      await sendTaskNotification(
        assignUserId,
        NOTIFICATION_TYPES.TASK_ACCEPTED,
        getTaskDetails,
        getRequestedTask?.user,
        'task',
        taskOwner._id
      );
    } else if (status === "reject" && getTaskDetails?.status === "pending") {
      // When task is pending and status becomes reject, change task status to cancel
      await taskModel.findOneAndUpdate(
        { _id: getRequestedTask.task },
        { status: "cancel" },
        { new: true }
      );
      const requester = await userModel.findById(getRequestedTask.user);
      const taskObj = await taskModel.findById(getRequestedTask.task);
      const taskOwner = await userModel.findById(getTaskDetails.userId);

      await sendTaskNotification(
        requester._id,
        NOTIFICATION_TYPES.TASK_REJECTED,
        taskObj,
        getTaskDetails,
        'task',
        taskOwner._id
      );
    } else if (status === "cancel" && getTaskDetails?.status === "pending") {
      // When task is pending and status becomes cancel, change task status to cancel
      await taskModel.findOneAndUpdate(
        { _id: getRequestedTask.task },
        { status: "cancel" },
        { new: true }
      );
      const taskOwner = await userModel.findById(getTaskDetails.userId);
      
      await sendTaskNotification(
        getRequestedTask.user,
        NOTIFICATION_TYPES.TASK_CANCELLED,
        taskObj,
        getTaskDetails,
        'task',
        taskOwner._id
      );
    }

    return res.status(200).json({
      status: true,
      message: "Task request updated successfully",
    });
  } catch (error) {
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.getManageTask = async (req, res) => {
  try {
    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);
    const { status } = req.body;

    const userArray = [
      {
        $lookup: {
          from: "reviews",
          let: { userId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: [{ $toObjectId: "$taskUser" }, "$$userId"],
                },
              },
            },
          ],
          as: "reviewData",
        },
      },
      {
        $addFields: {
          totalReview: { $size: "$reviewData" },
          isStarUser: { $in: ["$_id", userDetails?.starUser || []] },
          isMarkUnRead: { $in: ["$_id", userDetails?.markUnRead || []] },
        },
      },
      {
        $project: {
          name: 1,
          profileImage: 1,
          profession: 1,
          bio: 1,
          rating: 1,
          totalReview: 1,
          location: 1,
          isStarUser: 1,
          isMarkUnRead: 1,
        },
      },
    ];

    const query = [
      // Modified match to handle both user and toUser fields for chat and home tasks
      {
        $match: {
          $or: [
            { user: { $in: [userDetails?._id] } },
            { toUser: { $in: [userDetails?._id] } },
          ],
          status: { $in: status },
        },
      },
      {
        $lookup: {
          from: "tasks",
          localField: "task",
          foreignField: "_id",
          as: "task",
          pipeline: [
            {
              $lookup: {
                from: "subcategories",
                localField: "skills",
                foreignField: "_id",
                as: "skills",
              },
            },
            {
              $lookup: {
                from: "categories",
                localField: "type",
                foreignField: "_id",
                as: "type",
                pipeline: [{ $project: { subCategory: 0 } }],
              },
            },
            { $unwind: "$type" },
            {
              $lookup: {
                from: "users",
                localField: "userId",
                foreignField: "_id",
                pipeline: userArray,
                as: "user",
              },
            },
            { $unwind: "$user" },
            {
              $lookup: {
                from: "taskrequests",
                let: {
                  taskId: { $toObjectId: "$_id" },
                  userId: { $toObjectId: `${userId}` },
                },
                pipeline: [
                  {
                    $match: {
                      $expr: {
                        $and: [
                          { $eq: ["$task", "$$taskId"] },
                          { $eq: ["$user", "$$userId"] },
                          { $eq: ["$status", "pending"] },
                        ],
                      },
                    },
                  },
                ],
                as: "requestedTaskData",
              },
            },
            {
              $addFields: {
                isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] },
              },
            },
            {
              $project: {
                requestedTaskData: 0,
              },
            },
          ],
        },
      },
      {
        $unwind: { path: "$task", preserveNullAndEmptyArrays: true },
      },
      // Exclude tasks where the logged-in user is the creator
      {
        $match: {
          "task.userId": { $ne: userDetails._id },
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "toUser",
          foreignField: "_id",
          as: "toUser",
        },
      },
      {
        $unwind: { path: "$toUser", preserveNullAndEmptyArrays: true },
      },
      {
        $lookup: {
          from: "taskrequests",
          let: { taskId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    {
                      $in: [
                        "$status",
                        [
                          "accept",
                          "complete",
                          "cancelRequest",
                          "completeRequest",
                          "cancel",
                        ],
                      ],
                    },
                  ],
                },
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "user",
                foreignField: "_id",
                pipeline: userArray,
                as: "assignedUser",
              },
            },
            {
              $unwind: "$assignedUser",
            },
          ],
          as: "taskRequest",
        },
      },
      {
        $addFields: {
          assignedUser: { $arrayElemAt: ["$taskRequest.assignedUser", 0] },
          taskImages: { $arrayElemAt: ["$taskRequest.images", 0] },

          // Extract current status from the taskRequest array if exists
          currentStatus: { $arrayElemAt: ["$taskRequest.status", 0] },
        },
      },
      {
        $addFields: {
          // If currentStatus exists, use it; otherwise, use the status from the task model
          "task.images": "$images",
          "task.currentStatus": {
            $ifNull: ["$currentStatus", "$status"], // Ensure we set the correct status
          },
          "task.descriptionByUser": "$descriptionByUser",
          "task.descriptionByToUser": "$descriptionByToUser",
        },
      },
      {
        $project: {
          _id: 1,
          task: 1,
          user: 1,
          toUser: 1,
          createdAt: 1,
          updatedAt: 1,
        },
      },
    ];

    console.log("Aggregation Query:", JSON.stringify(query, null, 2)); // Log the aggregation query

    const taskList = await taskRequestModel.aggregate(query);

    console.log("Task List Result:", JSON.stringify(taskList, null, 2)); // Log the result of the aggregation

    if (!taskList) {
      return res.status(400).json({
        status: false,
        message: "Task request not found",
      });
    }
    return res.status(200).json({
      status: true,
      message: "Task request created successfully",
      data: taskList,
    });
  } catch (error) {
    console.error("Error in getManageTaskRequest:", error); // Log the error
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.getManageTaskRequest = async (req, res) => {
  try {
    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);

    const { status } = req.body;

    console.log("🔍 DEBUG: getManageTaskRequest started");
    console.log("🔍 DEBUG: userId:", userId);
    console.log("🔍 DEBUG: status filter:", status);

    const userArray = [
      {
        $lookup: {
          from: "reviews",
          let: { userId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $eq: [{ $toObjectId: "$taskUser" }, "$$userId"],
                },
              },
            },
          ],
          as: "reviewData",
        },
      },
      {
        $addFields: {
          totalReview: { $size: "$reviewData" },
          isStarUser: { $in: ["$_id", userDetails?.starUser || []] },
          isMarkUnRead: { $in: ["$_id", userDetails?.markUnRead || []] },
        },
      },
      {
        $project: {
          name: 1,
          profileImage: 1,
          profession: 1,
          bio: 1,
          rating: 1,
          totalReview: 1,
          location: 1,
          isStarUser: 1,
          isMarkUnRead: 1,
        },
      },
    ];

    const query = [
      {
        $match: {
          userId: userDetails?._id,
          taskType: { $in: ["home", "chat"] },
          status: { $in: status },
        },
      },

      {
        $lookup: {
          from: "subcategories",
          localField: "skills",
          foreignField: "_id",
          as: "skills",
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "type",
          foreignField: "_id",
          as: "type",
          pipeline: [{ $project: { subCategory: 0 } }],
        },
      },
      { $unwind: "$type" },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          pipeline: userArray,
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $lookup: {
          from: "taskrequests",
          let: {
            taskId: { $toObjectId: "$_id" },
            userId: { $toObjectId: `${userId}` },
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                    { $eq: ["$status", "pending"] },
                  ],
                },
              },
            },
          ],
          as: "requestedTaskData",
        },
      },
      {
        $addFields: {
          isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] },
        },
      },
      {
        $project: {
          requestedTaskData: 0,
        },
      },
      {
        $lookup: {
          from: "taskrequests",
          let: { taskId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    {
                      $in: [
                        "$status",
                        [
                          "accept",
                          "complete",
                          "cancelRequest",
                          "completeRequest",
                          "cancel",
                          "reject",
                        ],
                      ],
                    },
                  ],
                },
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "user",
                foreignField: "_id",
                pipeline: userArray,
                as: "assignedUserFromUser",
              },
            },
            {
              $lookup: {
                from: "users",
                localField: "toUser",
                foreignField: "_id",
                pipeline: userArray,
                as: "assignedUserFromToUser",
              },
            },
            {
              $unwind: {
                path: "$assignedUserFromUser",
                preserveNullAndEmptyArrays: true,
              },
            },
            {
              $unwind: {
                path: "$assignedUserFromToUser",
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
          as: "taskRequest",
        },
      },
      {
        $addFields: {
          // For chat tasks, use toUser; for home tasks, use user
          // Show assigned user for all statuses except pending
          assignedUser: {
            $cond: {
              if: { $eq: ["$status", "pending"] },
              then: null, // No assigned user for pending tasks
              else: {
                $cond: {
                  if: { $eq: ["$taskType", "chat"] }, // For chat tasks, use toUser
                  then: {
                    $arrayElemAt: ["$taskRequest.assignedUserFromToUser", 0],
                  },
                  else: {
                    $arrayElemAt: ["$taskRequest.assignedUserFromUser", 0],
                  }, // For home tasks, use user
                },
              },
            },
          },
          taskImages: { $arrayElemAt: ["$taskRequest.images", 0] },
          requestId: { $arrayElemAt: ["$taskRequest._id", 0] },
          // For chat tasks, always use status from taskRequest, for home tasks use task status if no taskRequest
          // Get the latest status from taskRequest array (last element)
          currentStatus: {
            $cond: {
              if: { $eq: ["$taskType", "chat"] },
              then: {
                $let: {
                  vars: {
                    latestRequest: { $arrayElemAt: ["$taskRequest", -1] }, // Get the last/most recent taskRequest
                  },
                  in: "$$latestRequest.status",
                },
              }, // Always use taskRequest status for chat
              else: {
                $let: {
                  vars: {
                    latestRequest: { $arrayElemAt: ["$taskRequest", -1] }, // Get the last/most recent taskRequest
                  },
                  in: { $ifNull: ["$$latestRequest.status", "$status"] },
                },
              }, // For home tasks, fallback to task status
            },
          },
          descriptionByUser: { $arrayElemAt: ["$taskRequest.descriptionByUser", 0] },
          descriptionByToUser: { $arrayElemAt: ["$taskRequest.descriptionByToUser", 0] },
        },
      },
      {
        $project: {
          _id: 1,
          userId: 1,
          taskType: 1,
          skills: 1,
          type: 1,
          user: 1,
          status: 1,
          name: 1,
          title: 1,
          description: 1,
          createdAt: 1,
          updatedAt: 1,
          credit_hours: 1,
          location: 1,
          rating: 1,
          searchCount: 1,
          task_assign: 1,
          task_assign_user: 1,
          schedule_time: 1,
          assignedUser: 1,
          taskImages: 1,
          currentStatus: 1,
          requestId: 1,
          descriptionByToUser: 1,
          descriptionByUser: 1,
          taskRequest: 1, // Keep taskRequest for debugging
        },
      },
    ];

    console.log("🔍 DEBUG: Executing aggregation query...");
    const taskList = await taskModel.aggregate(query);
    console.log("🔍 DEBUG: Raw aggregation result count:", taskList.length);

    // Debug each task
    taskList.forEach((task, index) => {
      console.log(`🔍 DEBUG: Task ${index + 1}:`);
      console.log(`  - Task ID: ${task._id}`);
      console.log(`  - Task Type: ${task.taskType}`);
      console.log(`  - Task Status: ${task.status}`);
      console.log(`  - Current Status: ${task.currentStatus}`);
      console.log(`  - Request ID: ${task.requestId}`);
      console.log(
        `  - TaskRequest Array Length: ${
          task.taskRequest ? task.taskRequest.length : 0
        }`
      );

      if (task.taskRequest && task.taskRequest.length > 0) {
        console.log(
          `  - TaskRequest Statuses:`,
          task.taskRequest.map((tr) => tr.status)
        );
        console.log(
          `  - TaskRequest IDs:`,
          task.taskRequest.map((tr) => tr._id)
        );
      } else {
        console.log(`  - No TaskRequest found`);
      }
      console.log("  ---");
    });

    // Format the response to wrap each task inside a `task` object
    const formattedResponse = taskList.map((task) => ({
      _id: task.requestId || task._id, // Use task._id as fallback if no requestId
      task: {
        _id: task._id,
        userId: task.userId,
        taskType: task.taskType,
        skills: task.skills,
        type: task.type,
        user: task.user,
        status: task.status,
        name: task.name,
        title: task.title,
        description: task.description,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
        credit_hours: task.credit_hours,
        location: task.location,
        rating: task.rating,
        searchCount: task.searchCount,
        task_assign: task.task_assign,
        task_assign_user: task.task_assign_user,
        assignedUser: task.assignedUser || null, // Ensure assignedUser is null if not found
        schedule_time: task.schedule_time,
        images: task.taskImages || [], // Ensure images is empty array if not found
        currentStatus: task.currentStatus,
        requestId: task.requestId,
        descriptionByToUser:
          task.currentStatus === "pending" ? null : task.descriptionByToUser,
        descriptionByUser:
          task.currentStatus === "pending" ? null : task.descriptionByUser,
      },
    }));

    console.log(
      "🔍 DEBUG: Final formatted response count:",
      formattedResponse.length
    );
    console.log(
      "🔍 DEBUG: Sample formatted response:",
      JSON.stringify(formattedResponse[0], null, 2)
    );

    return res.status(200).json({
      status: true,
      message: "Task request retrieved successfully",
      data: formattedResponse,
    });
  } catch (error) {
    console.error("🔍 DEBUG: Error in getManageTaskRequest:", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.requestCancelOrCompleteTask = async (req, res) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false
    /* #swagger.requestBody = {
           required: true,
            content: {
              "multipart/form-data": {
                schema: {
                  type: "object",
                  properties: {
                    task: { 
                      type: "string",
                      description: "Task ID"
                    },
                    toUser: { 
                      type: "string",
                      description: "User ID to send request to"
                    },
                    description: { 
                      type: "string",
                      description: "Description of the request"
                    },
                    status: { 
                      type: "string",
                      description: "Status of the request (cancelRequest/completeRequest)",
                      enum: ["cancelRequest", "completeRequest"]
                    },
                    files: {
                      type: "array",
                      items: {
                        type: "string",
                        format: "binary"
                      },
                      description: "Array of files (images, PDFs, or ZIP files) to upload. Maximum 5 files, 10MB each."
                    }
                  },
                  required: ["task", "toUser", "status"]
                }
              }
            }
          }
      */

    const userId = req.user._id;
    const { task, toUser, status, description } = req.body;
    const getRequestedTask = await taskRequestModel.findOne({
      task: task,
      status: "cancelRequest",
      $or: [
        { user: userId, toUser },
        { toUser: userId, user: toUser },
      ],
    });
    if (getRequestedTask) {
      return res.status(400).json({
        status: false,
        message: "Request for cancel task already sent",
      });
    }

    // Process uploaded files
    const files = req.files
      ? req.files.map((file) => ({
          fileName: file.originalname,
          fileUrl: file.location, // S3 URL
          size: file.size,
        }))
      : [];

    // Check if a request already exists for this task, user, toUser, and status
    let taskRequest = await taskRequestModel.findOne({
      task,
      // user: userId,
      // toUser,
      // status
    });

    let previousStatus = taskRequest ? taskRequest.status : null;

    if (taskRequest) {
      // If previous status is 'pending' and new status is 'reject', update to 'reject'
      if (previousStatus === "pending" && status === "reject") {
        taskRequest = await taskRequestModel.findOneAndUpdate(
          { _id: taskRequest._id },
          {
            descriptionByUser: description,
            images: files,
            status: "reject",
          },
          { new: true }
        );
      } else {
        // Update the existing request
        taskRequest = await taskRequestModel.findOneAndUpdate(
          { _id: taskRequest._id },
          {
            descriptionByUser: description,
            images: files,
            status: status,
          },
          { new: true }
        );
      }
    } else {
      // Create a new request
      taskRequest = await taskRequestModel.create({
        task,
        user: userId,
        toUser,
        status,
        descriptionByUser: description,
        images: files,
      });
    }

    if (!taskRequest) {
      return res.status(400).json({
        status: false,
        message: "Task request not created or updated",
      });
    }
    // Get task details and requester details for notification
    const taskDetails = await taskModel.findById(task);
    const requesterDetails = await userModel.findById(userId);
    const taskOwner = await userModel.findById(taskDetails.userId);

    // Send notification based on request type
    try {
      if (status === "cancelRequest") {
        await sendTaskNotification(
          toUser,
          NOTIFICATION_TYPES.TASK_CANCEL_REQUESTED,
          taskDetails,
          requesterDetails,
          'task',
          taskOwner._id
        );
      } else if (status === "completeRequest") {
        await sendTaskNotification(
          toUser,
          NOTIFICATION_TYPES.TASK_COMPLETE_REQUESTED,
          taskDetails,
          requesterDetails,
          'task',
          taskOwner._id
        );
      }
    } catch (notificationError) {
      console.error(
        "Error sending cancel/complete request notification:",
        notificationError
      );
    }
    return res.status(200).json({
      taskRequest,
      status: true,
      message: "Sent task request successfully",
    });
  } catch (error) {
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.updateRequestCancelOrCompleteTask = async (req, res) => {
  try {
    const userId = req.user._id;
    const { requestId, status, description, images, taskDataId } = req.body;

    console.log("➡️ updateRequestCancelOrCompleteTask triggered");
    console.log("User:", userId);
    console.log("Request ID:", requestId);
    console.log("New Status:", status);

    // Handle ownerCancel case separately since it doesn't require a requestId
    if (status === "ownerCancel" && taskDataId) {
      console.log("🔄 Owner cancelling pending task...");
      
      const taskData = await taskModel.findOne({ _id: taskDataId });
      
      if (!taskData) {
        console.error("❌ Task not found");
        return res.status(400).json({
          status: false,
          message: "Task not found",
        });
      }

      if (taskData.status !== "pending") {
        console.error("❌ Task is not in pending status");
        return res.status(400).json({
          status: false,
          message: "Task is not in pending status",
        });
      }

      // Refund credits and update task status to cancel
      await taskModel.findOneAndUpdate({ _id: taskDataId }, { status: "cancel" });
      await refundTaskCredits(taskData.userId, taskData);
      
      // Find and update all task requests for this task to reject status
      const updatedTaskRequests = await taskRequestModel.updateMany(
        { task: taskDataId },
        { status: "reject" }
      );
      
      console.log(`📝 Updated ${updatedTaskRequests.modifiedCount} task requests to reject status`);
      
      // Only send notifications if there were task requests that were updated
      if (updatedTaskRequests.modifiedCount > 0) {
        // Find all the users whose task requests were updated
        const rejectedTaskRequests = await taskRequestModel.find({
          task: taskDataId,
          status: "reject"
        }).populate('user', 'name');
        
        // Send notifications to each user whose request was rejected
        for (const taskRequest of rejectedTaskRequests) {
          try {
            await sendTaskNotification(
              taskRequest.user,
              NOTIFICATION_TYPES.TASK_CANCELLED,
              taskDataId,
              null,
              'task',
              taskData.userId
            );
            console.log(`📧 Notification sent to user: ${taskRequest.user.name || taskRequest.user}`);
          } catch (notificationError) {
            console.error(
              `Error sending task cancelled notification to user ${taskRequest.user}:`,
              notificationError
            );
          }
        }
      } else {
        console.log("📧 No task requests were updated, skipping notifications");
      }

      return res.status(200).json({
        status: true,
        message: "Task cancelled successfully by owner",
        updatedRequestsCount: updatedTaskRequests.modifiedCount
      });
    }

    // For all other cases, requestId is required
    if (!requestId) {
      console.error("❌ Request ID is required for this operation");
      return res.status(400).json({
        status: false,
        message: "Request ID is required for this operation",
      });
    }

    const getRequestedTask = await taskRequestModel.findOne({ _id: requestId });

    if (!getRequestedTask) {
      console.error("❌ Task request not found");
      return res.status(400).json({
        status: false,
        message: "Task request not found",
      });
    }

    console.log("📦 Found Requested Task:", getRequestedTask.status);

    // Update description and images regardless of logic
    const updateTaskRequest = await taskRequestModel.findOneAndUpdate(
      { _id: requestId },
      {
        status,
        descriptionByToUser: description,
        images,
      },
      { new: true }
    );

    if (!updateTaskRequest) {
      console.error("❌ Failed to update task request");
      return res.status(400).json({
        status: false,
        message: "Task request not updated",
      });
    }

    // Main logic for handling status transitions
    const taskId = getRequestedTask.task;
    const taskDetails = await taskModel.findById(taskId);
    const taskOwner = await userModel.findById(taskDetails.userId);

    if (
      getRequestedTask.status === "completeRequest" &&
      status === "complete"
    ) {
      console.log("✅ Completing task...");

      await taskModel.findOneAndUpdate({ _id: taskId }, { status: "complete" });
      await taskRequestModel.findOneAndUpdate(
        { _id: requestId },
        { status: "complete" }
      );

      // Award earned credits to the user who completed the task
      const assigneeUserId = getRequestedTask.user;
      const completedTask = await taskModel.findById(taskId);
      const earnedCredits = completedTask.credit_hours || 0;
      if (earnedCredits > 0) {
        let assigneeCredits = await creditModel.findOne({
          userId: assigneeUserId,
        });
        if (!assigneeCredits) {
          assigneeCredits = new creditModel({
            userId: assigneeUserId,
            purchasedCredits: 0,
            earnedCredits: 0,
            spentCredits: 0,
            availableCredits: 0,
            totalCredits: 0,
            maxCreditsAllowed: 5,
          });
        }
        assigneeCredits.earnedCredits += earnedCredits;
        assigneeCredits.availableCredits += earnedCredits;
        assigneeCredits.totalCredits += earnedCredits;
        await assigneeCredits.save();
        // Add credit history entry
        await creditHistoryModel.create({
          userId: assigneeUserId,
          type: "EARNED",
          amount: earnedCredits,
          description: `Earned credits for completing task: ${completedTask.title}`,
          taskId: completedTask._id,
          balanceAfter: assigneeCredits.availableCredits,
        });
      }
      const assignee = await userModel.findById(getRequestedTask.toUser);
      await sendTaskNotification(
        getRequestedTask.user,
        NOTIFICATION_TYPES.TASK_COMPLETED,
        completedTask,
        assignee,
        'task',
        taskOwner._id
      );
    
    } else if (
      getRequestedTask.status === "cancelRequest" &&
      status === "reject"
    ) {
      console.log("🛑 Cancelling task...");

      await taskModel.findOneAndUpdate({ _id: taskId }, { status: "accept" });
      await taskRequestModel.findOneAndUpdate(
        { _id: requestId },
        { status: "accept" }
      );
      try {
        await sendTaskNotification(
          getRequestedTask.user,
          NOTIFICATION_TYPES.TASK_CANCEL_REQUEST_REJECTED,
          taskDetails._id,
          null,
          'task',
          taskOwner._id
        );
      } catch (notificationError) {
        console.error(
          "Error sending cancel request rejected notification:",
          notificationError
        );
      }
    } else if (
      getRequestedTask.status === "cancelRequest" &&
      status === "cancel"
    ) {
      console.log("🛑 Cancelling task...");

      // Get task credits to refund
      const creditsToRefund = taskDetails.credit_hours || 0;
      
      // Find user's credit record
      const userCredits = await creditModel.findOne({ userId: taskDetails.userId });
      
      if (userCredits && creditsToRefund > 0) {
        // Refund credits to user's account
        userCredits.spentCredits = Math.max(0, userCredits.spentCredits - creditsToRefund);
        userCredits.availableCredits += creditsToRefund;
        await userCredits.save();
        
        // Create credit history entry for the refund
        await creditHistoryModel.create({
          userId: taskDetails.userId,
          type: "REFUND",
          amount: creditsToRefund,
          description: `Credits refunded for cancelled task: ${taskDetails.title}`,
          taskId: taskDetails._id,
          balanceAfter: userCredits.availableCredits,
        });
        
        console.log(`🔄 Refunded ${creditsToRefund} credits to user ${taskDetails.userId}`);
      }
      
      await taskModel.findOneAndUpdate({ _id: taskId }, { status: "cancel" });
      await taskRequestModel.findOneAndUpdate(
        { _id: requestId },
        { status: "cancel" }
      );
      if (!taskDetails._id) taskDetails._id = taskId;
      console.log(getRequestedTask.user)
      try {
        await sendTaskNotification(
          getRequestedTask.user,
          NOTIFICATION_TYPES.TASK_CANCEL_REQUEST_ACCEPTED,
          taskDetails._id,
          null,
          'task',
          taskOwner._id
        );
      } catch (notificationError) {
        console.error(
          "Error sending cancel request accepted notification:",
          notificationError
        );
      }
    } else if (
      getRequestedTask.status === "completeRequest" &&
      status === "reject"
    ) {
      console.log("↩️ Reverting complete request back to 'accept'");

      await taskModel.findOneAndUpdate({ _id: taskId }, { status: "accept" });
      await taskRequestModel.findOneAndUpdate(
        { _id: requestId },
        { status: "accept" }
      );
      if (!taskDetails._id) taskDetails._id = taskId;
      try {
        await sendTaskNotification(
          getRequestedTask.user,
          NOTIFICATION_TYPES.TASK_COMPLETE_REQUEST_REJECTED,
          taskDetails._id,
          null,
          'task',
          taskOwner._id
        );
      } catch (notificationError) {
        console.error(
          "Error sending complete request rejected notification:",
          notificationError
        );
      }
    } else if (getRequestedTask.status === "pending" && status === "cancel") {
      console.log("↩️ Cancelling pending task");
      
      // Refund credits to the task owner
      await refundTaskCredits(taskDetails.userId, taskDetails);

      // Get task credits to refund
      const creditsToRefund = taskDetails.credit_hours || 0;
      
      // Find user's credit record
      const userCredits = await creditModel.findOne({ userId: taskDetails.userId });
      
      if (userCredits && creditsToRefund > 0) {
        // Refund credits to user's account
        userCredits.spentCredits = Math.max(0, userCredits.spentCredits - creditsToRefund);
        userCredits.availableCredits += creditsToRefund;
        await userCredits.save();
        
        // Create credit history entry for the refund
        await creditHistoryModel.create({
          userId: taskDetails.userId,
          type: "REFUND",
          amount: creditsToRefund,
          description: `Credits refunded for cancelled task: ${taskDetails.title}`,
          taskId: taskDetails._id,
          balanceAfter: userCredits.availableCredits,
        });
        
        console.log(`🔄 Refunded ${creditsToRefund} credits to user ${taskDetails.userId}`);
      }
      
      await taskModel.findOneAndUpdate({ _id: taskId }, { status: "cancel" });
      await taskRequestModel.findOneAndUpdate(
        { _id: requestId },
        { status: "cancel" }
      );
      // Send notification to requester that task was cancelled
      if (!taskDetails._id) taskDetails._id = taskId;
      try {
        await sendTaskNotification(
          getRequestedTask.user,
          NOTIFICATION_TYPES.TASK_CANCELLED,
          taskDetails._id,
          null,
          'task',
          taskOwner._id
        );
      } catch (notificationError) {
        console.error(
          "Error sending task cancelled notification:",
          notificationError
        );
      }
      
    }
    const taskData = await taskModel.findOne({ _id: taskDataId });
     if (taskData && taskData.status === "pending" && status === "ownerCancel") {
      console.log("🔄 Owner cancelling pending task...");

      // Refund credits and update task status to cancel
      await refundTaskCredits(taskData.userId, taskData);
      await taskModel.findOneAndUpdate({ _id: taskDataId }, { status: "cancel" });
      
      // Find and update all task requests for this task to reject status
      const updatedTaskRequests = await taskRequestModel.updateMany(
        { task: taskDataId },
        { status: "reject" }
      );
      
      console.log(`📝 Updated ${updatedTaskRequests.modifiedCount} task requests to reject status`);
      
      // Send notification to task owner that task was cancelled
      try {
        await sendTaskNotification(
          taskData.userId, // Use userId instead of user
          NOTIFICATION_TYPES.TASK_CANCELLED,
          taskDataId,
          null,
          'task',
          taskData.userId
        );
      } catch (notificationError) {
        console.error(
          "Error sending task cancelled notification:",
          notificationError
        );
      }
    }
    
    else {
      console.log("⚠️ No specific status transition matched.");
    }

    return res.status(200).json({
      status: true,
      message: "Task request updated successfully",
    });
  } catch (error) {
    console.error("🔥 Internal error:", error.message);
    return res.status(500).json({
      status: false,
      error: error.message,
    });
  }
};

exports.manageTaskDetails = async (req, res) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    /*  #swagger.parameters['task'] = {
             in: 'query',
             type: 'string',
             required: true
     } */

    const userId = req.user._id;
    const { task } = req.query;
    const currentUser = await findUserById(userId, res);

    // const scheduleTimesQuery = await this.scheduleTimesGetLocalFormate()

    const queryArray = [
      { $match: { _id: new mongoose.Types.ObjectId(task) } },
      {
        $lookup: {
          from: "subcategories",
          localField: "skills",
          foreignField: "_id",
          as: "skills",
        },
      },
      {
        $lookup: {
          from: "categories",
          localField: "type",
          foreignField: "_id",
          as: "type",
          pipeline: [{ $project: { subCategory: 0 } }],
        },
      },
      { $unwind: "$type" },
      {
        $lookup: {
          from: "users",
          localField: "userId",
          foreignField: "_id",
          pipeline: [
            {
              $lookup: {
                from: "reviews",
                let: { userId: "$_id" },
                pipeline: [
                  {
                    $match: {
                      $expr: {
                        $eq: [{ $toObjectId: "$taskUser" }, "$$userId"],
                      },
                    },
                  },
                ],
                as: "reviewData",
              },
            },
            {
              $addFields: {
                totalReview: { $size: "$reviewData" },
                isStarUser: { $in: ["$_id", currentUser?.starUser || []] },
                isMarkUnRead: { $in: ["$_id", currentUser?.markUnRead || []] },
              },
            },
            {
              $project: {
                name: 1,
                profileImage: 1,
                profession: 1,
                bio: 1,
                rating: 1,
                totalReview: 1,
                isStarUser: 1,
                isMarkUnRead: 1,
                favoriteUsers: 1,
                favoriteTasks: 1,
              },
            },
          ],
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $lookup: {
          from: "not-interesteds",
          let: {
            taskId: { $toObjectId: "$_id" },
            userId: { $toObjectId: `${userId}` },
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                  ],
                },
              },
            },
            {
              $project: {
                reason: 1,
              },
            },
            {
              $lookup: {
                from: "reasons",
                localField: "reason",
                foreignField: "_id",
                as: "reasonsData",
              },
            },
            {
              $unwind: {
                path: "$reasonsData",
                preserveNullAndEmptyArrays: true,
              },
            },
          ],
          as: "notinterestedData",
        },
      },
      {
        $addFields: {
          isNotInterested: { $gt: [{ $size: "$notinterestedData" }, 0] },
        },
      },
      {
        $lookup: {
          from: "taskrequests",
          let: {
            taskId: { $toObjectId: "$_id" },
            userId: { $toObjectId: `${userId}` },
          },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$task", "$$taskId"] },
                    { $eq: ["$user", "$$userId"] },
                    { $eq: ["$status", "pending"] },
                  ],
                },
              },
            },
          ],
          as: "requestedTaskData",
        },
      },
      {
        $addFields: {
          isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] },
        },
      },
      {
        $addFields: {
          isFavorite: {
            $in: [
              new mongoose.Types.ObjectId(task),
              currentUser.favoriteTasks || [],
            ],
          },
        },
      },
      {
        $unwind: {
          path: "$notinterestedData",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $addFields: {
          reason: "$notinterestedData.reasonsData", // Add only the 'title' field to root
        },
      },
      {
        $lookup: {
          from: "reviews",
          let: { task: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$task", "$$task"] },
              },
            },
          ],
          as: "taskReviewData",
        },
      },
      {
        $addFields: {
          totalTaskReview: { $size: "$taskReviewData" },
        },
      },
      { $project: { notinterestedData: 0, taskReviewData: 0 } },
    ];

    const [taskDetails] = await taskModel.aggregate(queryArray);

    res.status(200).json({
      status: true,
      message: "Task details retrieve successfully",
      data: taskDetails,
    });
  } catch (error) {
    console.log("taskList--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

/* -------- functions ------ */
const refundTaskCredits = async (userId, task) => {
  if (!task || !task.credit_hours) return;
  
  const creditsToRefund = task.credit_hours;
  const userCredits = await creditModel.findOne({ userId });
  
  if (!userCredits || creditsToRefund <= 0) return;
  
  // Refund credits to user's account
  userCredits.spentCredits = Math.max(0, userCredits.spentCredits - creditsToRefund);
  userCredits.availableCredits += creditsToRefund;
  await userCredits.save();
  
  // Create credit history entry for the refund
  await creditHistoryModel.create({
    userId,
    type: "REFUND",
    amount: creditsToRefund,
    description: `Credits refunded for cancelled task: ${task.title || 'Task'}`,
    taskId: task._id,
    balanceAfter: userCredits.availableCredits,
  });
  
  console.log(`🔄 Refunded ${creditsToRefund} credits to user ${userId}`);
};

exports.taskFindById = async (taskId, res) => {
  const findTask = await taskModel.findById(taskId);
  // console.log("findTask==>", findTask);
  if (!findTask)
    return res.status(404).json({ status: false, message: "Task Not Found" });
  return findTask;
};

// Helper function to validate and filter task request statuses
exports.validateAndFilterTaskStatuses = (statusArray) => {
  const validStatuses = [
    "pending",
    "accept",
    "reject",
    "cancelRequest",
    "completeRequest",
    "complete",
    "cancel",
  ];

  if (!statusArray || !Array.isArray(statusArray) || statusArray.length === 0) {
    return {
      isValid: false,
      message: "Status array is required and must not be empty",
      filteredStatuses: [],
    };
  }

  const filteredStatuses = statusArray.filter((s) => validStatuses.includes(s));

  if (filteredStatuses.length === 0) {
    return {
      isValid: false,
      message: "No valid statuses provided",
      filteredStatuses: [],
    };
  }

  return {
    isValid: true,
    message: "Status validation successful",
    filteredStatuses: filteredStatuses,
  };
};

// Helper function to get task request aggregation pipeline
exports.getTaskRequestAggregationPipeline = (
  userId,
  userDetails,
  userArray,
  filteredStatuses
) => {
  return [
    {
      $match: {
        user: { $in: [userDetails?._id] },
        status: { $in: filteredStatuses },
      },
    },
    {
      $lookup: {
        from: "tasks",
        localField: "task",
        foreignField: "_id",
        as: "task",
        pipeline: [
          {
            $lookup: {
              from: "subcategories",
              localField: "skills",
              foreignField: "_id",
              as: "skills",
            },
          },
          {
            $lookup: {
              from: "categories",
              localField: "type",
              foreignField: "_id",
              as: "type",
              pipeline: [{ $project: { subCategory: 0 } }],
            },
          },
          { $unwind: "$type" },
          {
            $lookup: {
              from: "users",
              localField: "userId",
              foreignField: "_id",
              pipeline: userArray,
              as: "user",
            },
          },
          { $unwind: "$user" },
          {
            $lookup: {
              from: "taskrequests",
              let: {
                taskId: { $toObjectId: "$_id" },
                userId: { $toObjectId: `${userId}` },
              },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$task", "$$taskId"] },
                        { $eq: ["$user", "$$userId"] },
                        { $eq: ["$status", "pending"] },
                      ],
                    },
                  },
                },
              ],
              as: "requestedTaskData",
            },
          },
          {
            $addFields: {
              isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] },
            },
          },
          {
            $project: {
              requestedTaskData: 0,
            },
          },
        ],
      },
    },
    {
      $unwind: { path: "$task", preserveNullAndEmptyArrays: true },
    },
    // Exclude tasks where the logged-in user is the creator
    {
      $match: {
        "task.userId": { $ne: userDetails._id },
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "toUser",
        foreignField: "_id",
        as: "toUser",
      },
    },
    {
      $unwind: { path: "$toUser", preserveNullAndEmptyArrays: true },
    },
    {
      $addFields: {
        "task.images": "$images",
        "task.currentStatus": "$status",
        "task.descriptionByUser": "$descriptionByUser",
        "task.descriptionByToUser": "$descriptionByToUser",
      },
    },
    {
      $project: {
        _id: 1,
        task: 1,
        user: 1,
        toUser: 1,
        createdAt: 1,
        updatedAt: 1,
        status: 1,
        images: 1,
        descriptionByUser: 1,
        descriptionByToUser: 1,
      },
    },
    {
      $sort: { createdAt: -1 },
    },
  ];
};

exports.scheduleTimesGetLocalFormate = async () => {
  const query = [
    {
      $addFields: {
        scheduleTimeSet: {
          $map: {
            input: "$schedule_time",
            as: "record",
            in: {
              _id: "$$record._id",
              date: {
                $dateToString: {
                  format: "%Y-%m-%d",
                  date: "$$record.date",
                },
              },
              local_start_hour: {
                $mod: [
                  {
                    $hour: {
                      date: { $toDate: "$$record.start_time" },
                      timezone: "Asia/Kolkata",
                    },
                  },
                  12,
                ], // 12-hour format
              },
              local_start_minute: {
                $toString: {
                  $minute: {
                    date: { $toDate: "$$record.start_time" },
                    timezone: "Asia/Kolkata",
                  },
                },
              },
              local_start_am_pm: {
                $cond: [
                  {
                    $gte: [
                      {
                        $hour: {
                          date: { $toDate: "$$record.start_time" },
                          timezone: "Asia/Kolkata",
                        },
                      },
                      12,
                    ],
                  },
                  "PM",
                  "AM",
                ],
              },
              local_end_hour: {
                $mod: [
                  {
                    $hour: {
                      date: { $toDate: "$$record.end_time" },
                      timezone: "Asia/Kolkata",
                    },
                  },
                  12,
                ], // 12-hour format
              },
              local_end_minute: {
                $toString: {
                  $minute: {
                    date: { $toDate: "$$record.end_time" },
                    timezone: "Asia/Kolkata",
                  },
                },
              },
              local_end_am_pm: {
                $cond: [
                  {
                    $gte: [
                      {
                        $hour: {
                          date: { $toDate: "$$record.end_time" },
                          timezone: "Asia/Kolkata",
                        },
                      },
                      12,
                    ],
                  },
                  "PM",
                  "AM",
                ],
              },
            },
          },
        },
      },
    },
    {
      $addFields: {
        schedule_times: {
          $map: {
            input: "$scheduleTimeSet",
            as: "record",
            in: {
              _id: "$$record._id",
              date: "$$record.date",
              start_time: {
                $concat: [
                  { $toString: "$$record.local_start_hour" },
                  ":",
                  {
                    $cond: [
                      {
                        $eq: [{ $strLenCP: "$$record.local_start_minute" }, 1],
                      },
                      { $concat: ["0", "$$record.local_start_minute"] },
                      "$$record.local_start_minute",
                    ],
                  },
                  " ",
                  "$$record.local_start_am_pm",
                ],
              },
              end_time: {
                $concat: [
                  { $toString: "$$record.local_end_hour" },
                  ":",
                  {
                    $cond: [
                      {
                        $eq: [{ $strLenCP: "$$record.local_end_minute" }, 1],
                      },
                      { $concat: ["0", "$$record.local_end_minute"] },
                      "$$record.local_end_minute",
                    ],
                  },
                  " ",
                  "$$record.local_end_am_pm",
                ],
              },
            },
          },
        },
      },
    },
  ];
  return query;
};

exports.getGroupMessage = async (req, res) => {
  try {
    // #swagger.tags = ['Tasks']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    /*  #swagger.parameters['taskId'] = {
             in: 'query',
             type: 'string',
             required: true
     } */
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

    const { taskId, page = 1, limit = 10 } = req.query;
    console.log(taskId, "=========== taskId ===============");

    if (!taskId) {
      return res.status(400).json({
        status: false,
        message: "Task ID is required",
      });
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const groupMsg = await groupMessageModel
      .find({ taskId })
      .populate([{ path: "fromUser", select: "name profileImage" }])
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const totalCount = await groupMessageModel.countDocuments({ taskId });

    // Fetch the status of the task
    const task = await taskModel.findById(taskId).select("status");

    return res.status(200).json({
      status: true,
      message: "Group messages retrieved successfully",
      data: groupMsg,
      taskStatus: task ? task.status : null,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(totalCount / parseInt(limit)),
        totalCount: totalCount,
        hasNextPage: skip + groupMsg.length < totalCount,
        hasPrevPage: parseInt(page) > 1,
      },
    });
  } catch (error) {
    console.log(error, "=========== error in getGroupMessage ===============");
    return res.status(500).json({
      status: false,
      message: error.message,
    });
  }
};

// // Get manage task by single taskRequestId
// exports.getManageTaskById = async (req, res) => {
//   try {
//     const userId = req.user._id;
//     const userDetails = await findUserById(userId, res);
//     const { taskRequestId } = req.body;
//     if (!taskRequestId) {
//       return res.status(400).json({ status: false, message: "taskRequestId is required" });
//     }

//     const userArray = [
//       {
//         $lookup: {
//           from: "reviews",
//           let: { userId: "$_id" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $eq: [{ $toObjectId: "$taskUser" }, "$$userId"]
//                 }
//               }
//             }
//           ],
//           as: "reviewData",
//         },
//       },
//       {
//         $addFields: {
//           totalReview: { $size: "$reviewData" },
//           isStarUser: { $in: ["$_id", userDetails?.starUser || []] },
//           isMarkUnRead: { $in: ["$_id", userDetails?.markUnRead || []] },
//         }
//       },
//       {
//         $project: {
//           name: 1,
//           profileImage: 1,
//           profession: 1,
//           bio: 1,
//           rating: 1,
//           totalReview: 1,
//           location: 1,
//           isStarUser: 1,
//           isMarkUnRead: 1
//         },
//       },
//     ];

//     const query = [
//       { $match: { _id: mongoose.Types.ObjectId(taskRequestId) } },
//       {
//         $lookup: {
//           from: "tasks",
//           localField: "task",
//           foreignField: "_id",
//           as: "task",
//           pipeline: [
//             {
//               $lookup: {
//                 from: "subcategories",
//                 localField: "skills",
//                 foreignField: "_id",
//                 as: "skills",
//               },
//             },
//             {
//               $lookup: {
//                 from: "categories",
//                 localField: "type",
//                 foreignField: "_id",
//                 as: "type",
//                 pipeline: [{ $project: { subCategory: 0 } }]
//               },
//             },
//             { $unwind: "$type" },
//             {
//               $lookup: {
//                 from: "users",
//                 localField: "userId",
//                 foreignField: "_id",
//                 pipeline: userArray,
//                 as: "user",
//               },
//             },
//             { $unwind: "$user" },
//             {
//               $lookup: {
//                 from: "taskrequests",
//                 let: { taskId: { $toObjectId: "$_id" }, userId: { $toObjectId: `${userId}` } },
//                 pipeline: [
//                   {
//                     $match: {
//                       $expr: {
//                         $and: [
//                           { $eq: ["$task", "$$taskId"] },
//                           { $eq: ["$user", "$$userId"] },
//                           { $eq: ["$status", "pending"] },
//                         ],
//                       },
//                     },
//                   }
//                 ],
//                 as: "requestedTaskData",
//               },
//             },
//             {
//               $addFields: {
//                 isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] }
//               }
//             },
//             {
//               $project: {
//                 requestedTaskData: 0
//               }
//             }
//           ]
//         }
//       },
//       {
//         $unwind: { path: "$task", preserveNullAndEmptyArrays: true }
//       },
//       {
//         $match: {
//           "task.userId": { $ne: userDetails._id }
//         }
//       },
//       {
//         $lookup: {
//           from: "users",
//           localField: "toUser",
//           foreignField: "_id",
//           as: "toUser",
//         }
//       },
//       {
//         $unwind: { path: "$toUser", preserveNullAndEmptyArrays: true }
//       },
//       {
//         $lookup: {
//           from: "taskrequests",
//           let: { taskId: "$_id" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$task", "$$taskId"] },
//                     { $in: ["$status", ["accept", "complete", "cancelRequest", "completeRequest", "cancel"]] }
//                   ]
//                 }
//               }
//             },
//             {
//               $lookup: {
//                 from: "users",
//                 localField: "user",
//                 foreignField: "_id",
//                 pipeline: userArray,
//                 as: "assignedUser"
//               }
//             },
//             {
//               $unwind: "$assignedUser"
//             }
//           ],
//           as: "taskRequest"
//         }
//       },
//       {
//         $addFields: {
//           assignedUser: { $arrayElemAt: ["$taskRequest.assignedUser", 0] },
//           taskImages: { $arrayElemAt: ["$taskRequest.images", 0] },
//           currentStatus: { $arrayElemAt: ["$taskRequest.status", 0] }
//         }
//       },
//       {
//         $addFields: {
//           "task.images": "$images",
//           "task.currentStatus": {
//             $ifNull: ["$currentStatus", "$status"]
//           },
//           "task.descriptionByUser": "$descriptionByUser",
//           "task.descriptionByToUser": "$descriptionByToUser"
//         }
//       },
//       {
//         $project: {
//           _id: 1,
//           task: 1,
//           user: 1,
//           toUser: 1,
//           createdAt: 1,
//           updatedAt: 1
//         }
//       }
//     ];

//     const result = await taskRequestModel.aggregate(query);
//     if (!result || result.length === 0) {
//       return res.status(404).json({ status: false, message: "Task request not found" });
//     }
//     return res.status(200).json({
//       status: true,
//       message: "Task request fetched successfully",
//       data: result[0]
//     });
//   } catch (error) {
//     console.error("Error in getManageTaskById:", error);
//     res.status(500).json({ status: false, error: error.message });
//   }
// };

// // Get a single managed task by taskId (same aggregation as getManageTaskRequest)
// exports.getManageTaskRequestTaskId = async (req, res) => {
//   try {
//     const userId = req.user._id;
//     const userDetails = await findUserById(userId, res);
//     const { taskId } = req.query; // or req.body, depending on your routing

//     if (!taskId) {
//       return res.status(400).json({ status: false, message: "taskId is required" });
//     }

//     const { status } = req.body; // Optional: filter by status if needed

//     const userArray = [
//       {
//         $lookup: {
//           from: "reviews",
//           let: { userId: "$_id" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $eq: [{ $toObjectId: "$taskUser" }, "$$userId"]
//                 }
//               }
//             }
//           ],
//           as: "reviewData",
//         },
//       },
//       {
//         $addFields: {
//           totalReview: { $size: "$reviewData" },
//           isStarUser: { $in: ["$_id", userDetails?.starUser || []] },
//           isMarkUnRead: { $in: ["$_id", userDetails?.markUnRead || []] },
//         }
//       },
//       {
//         $project: {
//           name: 1,
//           profileImage: 1,
//           profession: 1,
//           bio: 1,
//           rating: 1,
//           totalReview: 1,
//           location: 1,
//           isStarUser: 1,
//           isMarkUnRead: 1
//         },
//       },
//     ];

//     const query = [
//       {
//         $match: {
//           _id: mongoose.Types.ObjectId(taskId),
//           userId: userDetails?._id,
//           taskType: { $in: ["home", "chat"] },
//           ...(status ? { status: { $in: status } } : {})
//         }
//       },
//       {
//         $lookup: {
//           from: "subcategories",
//           localField: "skills",
//           foreignField: "_id",
//           as: "skills",
//         },
//       },
//       {
//         $lookup: {
//           from: "categories",
//           localField: "type",
//           foreignField: "_id",
//           as: "type",
//           pipeline: [{ $project: { subCategory: 0 } }]
//         },
//       },
//       { $unwind: "$type" },
//       {
//         $lookup: {
//           from: "users",
//           localField: "userId",
//           foreignField: "_id",
//           pipeline: userArray,
//           as: "user",
//         },
//       },
//       { $unwind: "$user" },
//       {
//         $lookup: {
//           from: "taskrequests",
//           let: { taskId: { $toObjectId: "$_id" }, userId: { $toObjectId: `${userId}` } },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$task", "$$taskId"] },
//                     { $eq: ["$user", "$$userId"] },
//                     { $eq: ["$status", "pending"] },
//                   ],
//                 },
//               },
//             }
//           ],
//           as: "requestedTaskData",
//         },
//       },
//       {
//         $addFields: {
//           isRequested: { $gt: [{ $size: "$requestedTaskData" }, 0] }
//         }
//       },
//       {
//         $project: {
//           requestedTaskData: 0
//         }
//       },
//       {
//         $lookup: {
//           from: "taskrequests",
//           let: { taskId: "$_id" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: ["$task", "$$taskId"] },
//                     { $in: ["$status", ["accept", "complete", "cancelRequest", "completeRequest", "cancel", "reject"]] }
//                   ]
//                 }
//               }
//             },
//             {
//               $lookup: {
//                 from: "users",
//                 localField: "user",
//                 foreignField: "_id",
//                 pipeline: userArray,
//                 as: "assignedUserFromUser"
//               }
//             },
//             {
//               $lookup: {
//                 from: "users",
//                 localField: "toUser",
//                 foreignField: "_id",
//                 pipeline: userArray,
//                 as: "assignedUserFromToUser"
//               }
//             },
//             {
//               $unwind: { path: "$assignedUserFromUser", preserveNullAndEmptyArrays: true }
//             },
//             {
//               $unwind: { path: "$assignedUserFromToUser", preserveNullAndEmptyArrays: true }
//             }
//           ],
//           as: "taskRequest"
//         }
//       },
//       {
//         $addFields: {
//           assignedUser: {
//             $cond: {
//               if: { $eq: ["$status", "pending"] },
//               then: null,
//               else: {
//                 $cond: {
//                   if: { $eq: ["$taskType", "chat"] },
//                   then: { $arrayElemAt: ["$taskRequest.assignedUserFromToUser", 0] },
//                   else: { $arrayElemAt: ["$taskRequest.assignedUserFromUser", 0] }
//                 }
//               }
//             }
//           },
//           taskImages: { $arrayElemAt: ["$taskRequest.images", 0] },
//           requestId: { $arrayElemAt: ["$taskRequest._id", 0] },
//           currentStatus: {
//             $cond: {
//               if: { $eq: ["$taskType", "chat"] },
//               then: {
//                 $let: {
//                   vars: {
//                     latestRequest: { $arrayElemAt: ["$taskRequest", -1] } // Get the last/most recent taskRequest
//                   },
//                   in: "$$latestRequest.status",
//                 }
//               }, // Always use taskRequest status for chat
//               else: {
//                 $let: {
//                   vars: {
//                     latestRequest: { $arrayElemAt: ["$taskRequest", -1] }, // Get the last/most recent taskRequest
//                   },
//                   in: { $ifNull: ["$$latestRequest.status", "$status"] },
//                 }
//               } // For home tasks, fallback to task status
//             }
//           },
//           descriptionByUser: { $arrayElemAt: ["$taskRequest.descriptionByUser", 0] },
//           descriptionByToUser: { $arrayElemAt: ["$taskRequest.descriptionByToUser", 0] }
//         }
//       },
//       {
//         $project: {
//           _id: 1,
//           userId: 1,
//           taskType: 1,
//           skills: 1,
//           type: 1,
//           user: 1,
//           status: 1,
//           name: 1,
//           title: 1,
//           description: 1,
//           createdAt: 1,
//           updatedAt: 1,
//           credit_hours: 1,
//           location: 1,
//           rating: 1,
//           searchCount: 1,
//           task_assign: 1,
//           task_assign_user: 1,
//           schedule_time: 1,
//           assignedUser: 1,
//           taskImages: 1,
//           currentStatus: 1,
//           requestId: 1,
//           descriptionByToUser: 1,
//           descriptionByUser: 1,
//           taskRequest: 1
//         }
//       }
//     ];

//     const taskList = await taskModel.aggregate(query);

//     if (!taskList || taskList.length === 0) {
//       return res.status(404).json({ status: false, message: "Task not found" });
//     }

//     const task = taskList[0];
//     const formattedResponse = {
//       _id: task._id,
//       task: {
//         _id: task._id,
//         userId: task.userId,
//         taskType: task.taskType,
//         skills: task.skills,
//         type: task.type,
//         user: task.user,
//         status: task.status,
//         name: task.name,
//         title: task.title,
//         description: task.description,
//         createdAt: task.createdAt,
//         updatedAt: task.updatedAt,
//         credit_hours: task.credit_hours,
//         location: task.location,
//         rating: task.rating,
//         searchCount: task.searchCount,
//         task_assign: task.task_assign,
//         task_assign_user: task.task_assign_user,
//         assignedUser: task.assignedUser || null,
//         schedule_time: task.schedule_time,
//         images: task.taskImages || [],
//         currentStatus: task.currentStatus,
//         requestId: task.requestId,
//         descriptionByToUser: task.currentStatus === "pending" ? null : task.descriptionByToUser,
//         descriptionByUser: task.currentStatus === "pending" ? null : task.descriptionByUser
//       }
//     };

//     return res.status(200).json({
//       status: true,
//       message: "Task retrieved successfully",
//       data: formattedResponse
//     });
//   } catch (error) {
//     console.error("Error in getManageTaskByTaskId:", error);
//     res.status(500).json({ status: false, error: error.message });
//   }
// };
