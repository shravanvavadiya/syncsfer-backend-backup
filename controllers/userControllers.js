const userModel = require("../models/userModel");
const categoryModel = require("../models/categoryModel");
const subCategoryModel = require("../models/subCategoryModel");
const userTimeSlotModel = require("../models/timeSlotsModel");
const { singleFileName } = require("../service/fileUpload");
const Joi = require("../service/joiValidation");
const { uploadSingleImage } = require("../service/s3Service");
const pushNotificationModel = require("../models/pushNotificationModel");
const emailNotificationModel = require("../models/emailNotificationModel");
const { default: mongoose } = require("mongoose");
const reviewModel = require("../models/reviewModel");
const moment = require('moment');
const chatModel = require("../models/chatModel");
const taskRequestModel = require("../models/taskRequestModel");

exports.userProfile = async (req, res, next) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    /* #swagger.requestBody = {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: {
                  profileImage: { type: "string", format: "binary" },
                  name: { type: "string" },
                  profession: { type: "string" },
                  bio: { type: "string" },
                  address: { type: "string" },
                  skills: { type: "string" },
                  timeSlots: { type: "string" },
                },
              },
            },
          },
        } 
    */

    const userId = req.user._id;
    const userDetails = await this.findUserById(userId, res);

    const { profileImage, name, profession, bio, address, skills, timeSlots, latitude, longitude } =
      req.body;

    // const validateData = await Joi.userProfile.validateAsync(req.body);
    if (!req?.file) {
      return res.status(400).json({
        status: false,
        message:
          "No file uploaded, please select file, profileImage is required",
      });
    }

    // const profileImg = await singleFileName(req.file);
    const profileImg = await uploadSingleImage(req.file);
    // console.log("profileImg===>", profileImg);
    // console.log("Skills===>", skills?.split(","));


    // console.log("timeSlots===>", timeSlots);
    const userTimeData = JSON.parse(timeSlots);
    const timeSlotsId = [];
    if (userTimeData?.length > 0) {
      for (var i = 0; i < userTimeData?.length; i++) {
        var createTimeSlots = await userTimeSlotModel.create({
          userId: userDetails?._id,
          slot_date: userTimeData[i].slot_date,
          slots_time: userTimeData[i].slots_time,
        });
        timeSlotsId.push(createTimeSlots?._id);
      }
    }
    // console.log("timeSlotsId===>", timeSlotsId);
    // console.log("req.body ===========>", req.body);

    const updateUserPro = await userModel.findOneAndUpdate(
      { _id: userDetails?._id },
      {
        profileImage: profileImg,
        name: name,
        profession: profession,
        bio: bio,
        address: address,
        skills: skills?.split(","),
        userTimeSlots: timeSlotsId,
        isProfileComplete: true,
        latitude: +latitude,
        longitude: +longitude,
        location: { type: "Point", coordinates: [+longitude, +latitude] }
      },
      { new: true }
    );

    // const createPushNoti = await pushNotificationModel.create({
    //   userId: updateUserPro?._id,
    // });
    // const createEmailNoti = await emailNotificationModel.create({
    //   userId: updateUserPro?._id,
    // });
    // updateUserPro.pushNotification = createPushNoti?._id;
    // updateUserPro.emailNotification = createEmailNoti?._id;

    const newData = await userModel.findById(updateUserPro?._id).populate("userTimeSlots skills")

    res.status(200).json({
      status: true,
      message: "Profile update successfully",
      data: newData,
    });
  } catch (error) {
    console.log("userProfile--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.editProfile = async (req, res, next) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    /* #swagger.requestBody = {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: {
                  profileImage: { type: "string", format: "binary" },
                  name: { type: "string" },
                  profession: { type: "string" },
                  bio: { type: "string" },
                  address: { type: "string" },
                  skills: { type: "string" }
                },
              },
            },
          },
        } 
    */

    const userId = req.user._id;
    const userDetails = await this.findUserById(userId, res);

    const { profileImage, name, profession, bio, address, skills, latitude, longitude } = req.body;

    const bodyData = {};
    if (req?.file) {
      // const profileImg = await singleFileName(req.file);
      const profileImg = await uploadSingleImage(req.file);
      bodyData.profileImage = profileImg;
    }
    if (skills) {
      const allSkills = skills?.split(",");
      bodyData.skills = allSkills
    }

    if (name) {
      bodyData.name = name;
    }
    if (profession) {
      bodyData.profession = profession;
    }
    if (bio) {
      bodyData.bio = bio;
    }
    if (address) {
      bodyData.address = address;
    }
    if (latitude && longitude) {
      bodyData.latitude = +latitude;
      bodyData.longitude = +longitude;
      bodyData.location = { type: "Point", coordinates: [+longitude, +latitude] }
    }

    console.log("bodyData====>", bodyData);
    const updateUserPro = await userModel.findOneAndUpdate(
      { _id: userDetails?._id },
      { $set: { ...bodyData } },
      { new: true }
    );
    const newData = await userModel.findById(updateUserPro?._id).populate("userTimeSlots skills")

    res.status(200).json({
      status: true,
      message: "Profile update successfully",
      data: newData,
    });
  } catch (error) {
    console.log("editProfile--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.editUserTimeSlots = async (req, res, next) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    /*  #swagger.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        $ref: "#/components/schemas/timeSlotsCreate"
                    }  
                }
            }
        } 
    */

    const userId = req.user._id;
    const userDetails = await this.findUserById(userId, res);

    const timeSlots = req.body.timeSlots;

    console.log("timeSlots===>", timeSlots);
    await userTimeSlotModel.deleteMany({ userId: userDetails?._id });

    const timeSlotsId = [];
    if (timeSlots?.length > 0) {
      for (var i = 0; i < timeSlots?.length; i++) {
        var createTimeSlots = await userTimeSlotModel.create({
          userId: userDetails?._id,
          slot_date: timeSlots[i].slot_date,
          slots_time: timeSlots[i].slots_time,
        });
        timeSlotsId.push(createTimeSlots?._id);
      }
    }

    console.log("timeSlotsId===>", timeSlotsId);
    const updateTimeSlot = await userModel.findOneAndUpdate(
      { _id: userDetails?._id },
      { $set: { userTimeSlots: timeSlotsId } },
      { new: true }
    );
    const newData = await userModel.findById(updateTimeSlot?._id).populate("userTimeSlots skills")

    res.status(200).json({
      status: true,
      message: "Time Slots update successfully",
      data: newData,
    });
  } catch (error) {
    console.log("editUserTimeSlots--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};



// exports.getHomeUser = async (req, res) => {
//   try {
//     // #swagger.tags = ['Users']
//     // #swagger.autoBody = false
//     /* #swagger.security = [{
//           "bearerAuth": []
//     }] */

//     /* #swagger.parameters['latitude'] = {
//           in: 'query',
//           type: 'string',
//           required: false
//     } */
//     /* #swagger.parameters['longitude'] = {
//           in: 'query',
//           type: 'string',
//           required: false
//     } */

//     const userId = req.user._id;
//     const longitude = req.query.longitude;
//     const latitude = req.query.latitude;
//     const userDetails = await this.findUserById(userId, res);
//     console.log(userDetails._id, "========= userDetails._id  =======");
//     const userCoordinate = [+longitude, +latitude]
//     const startDate = moment().startOf("day").format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');
//     const currentTime = moment().utc().format("HH:mm");
//     
//     // Enhanced review lookup pipeline
//     const reviewLookupPipeline = [
//       {
//         $lookup: {
//           from: "reviews",
//           let: { userId: "$_id" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: {
//                   $and: [
//                     { $eq: [{ $toObjectId: "$taskUser" }, "$$userId"] },
//                     { $ne: [{ $toObjectId: "$user" }, "$$userId"] } // Skip self-reviews
//                   ]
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
//           averageRating: {
//             $cond: [
//               { $gt: [{ $size: "$reviewData" }, 0] },
//               { $avg: "$reviewData.rating" },
//               null
//             ]
//           }
//         }
//       }
//     ];

//     const nearByUserData = await userModel.aggregate([
//       {
//         $geoNear: {
//           near: {
//             type: "Point",
//             coordinates: userCoordinate,
//           },
//           distanceField: "distance",
//           spherical: true,
//           minDistance: 0,
//           maxDistance: Infinity,
//         },
//       },
//       {
//         $addFields: {
//           distanceInKilometers: { $divide: ["$distance", 1000], },
//         },
//       },
//       { $sort: { distanceInKilometers: 1 } },
//       { $limit: 3 },
//       { $match: { _id: { $nin: [userDetails._id] }, isProfileComplete: true } },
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
//           from: "timeslots",
//           localField: "userTimeSlots",
//           foreignField: "_id",
//           as: "userTimeSlots",
//           pipeline: [
//             {
//               $match: {
//                 slot_date: {
//                   $eq: new Date(startDate)
//                 },
//               }
//             }
//           ]

//         },
//       },
//       {
//         $addFields: {
//           isAvailable: {
//             $anyElementTrue: {
//               $map: {
//                 input: "$userTimeSlots",
//                 as: "slot",
//                 in: {
//                   $anyElementTrue: {
//                     $map: {
//                       input: "$$slot.slots_time",
//                       as: "time",
//                       in: {
//                         $and: [
//                           {
//                             $eq: ["$$slot.slot_date", new Date(startDate)]
//                           },
//                           {
//                             $lte: [
//                               { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.start_time" } } },
//                               currentTime
//                             ]
//                           },
//                           {
//                             $gte: [
//                               { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.end_time" } } },
//                               currentTime
//                             ]
//                           }
//                         ]
//                       }
//                     }
//                   }
//                 }
//               }
//             }
//           },
//         }
//       },
//       { $unset: ["refreshToken", "password", "reviews"] },
//       { $project: { distanceInKilometers: 0, favoriteTasks: 0, notIntrested: 0 } },
//       {
//         $addFields: {
//           isFavorite: { $in: ["$_id", userDetails?.favoriteUsers || []] }
//         }
//       },
//       ...reviewLookupPipeline,
//       { $project: { name: 1, email: 1, skills: 1, profileImage: 1, isFavorite: 1, totalReview: 1, averageRating: 1, rating: 1, profession: 1, isAvailable: 1 } },
//     ]);
//     
//     const newArray = nearByUserData.map((_data) => { return _data?._id })
//     const bestMatchUserData = await userModel.aggregate([
//       { $match: { $and: [{ _id: { $nin: [userDetails._id] } }, { skills: { $in: userDetails.skills } }, { isProfileComplete: true }] } },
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
//           from: "timeslots",
//           localField: "userTimeSlots",
//           foreignField: "_id",
//           as: "userTimeSlots",
//           pipeline: [
//             {
//               $match: {
//                 slot_date: {
//                   $eq: new Date(startDate)
//                 },
//               }
//             }
//           ]
//         },
//       },
//       {
//         $addFields: {
//           isAvailable: {
//             $anyElementTrue: {
//               $map: {
//                 input: "$userTimeSlots",
//                 as: "slot",
//                 in: {
//                   $anyElementTrue: {
//                     $map: {
//                       input: "$$slot.slots_time",
//                       as: "time",
//                       in: {
//                         $and: [
//                           {
//                             $eq: ["$$slot.slot_date", new Date(startDate)]
//                           },
//                           {
//                             $lte: [
//                               { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.start_time" } } },
//                               currentTime
//                             ]
//                           },
//                           {
//                             $gte: [
//                               { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.end_time" } } },
//                               currentTime
//                             ]
//                           }
//                         ]
//                       }
//                     }
//                   }
//                 }
//               }
//             }
//           },
//           isFavorite: true
//         }
//       },
//       { $unset: ["refreshToken", "password", "reviews"] },
//       { $project: { distanceInKilometers: 0, favoriteTasks: 0, notIntrested: 0 } },
//       {
//         $addFields: {
//           isFavorite: { $in: ["$_id", userDetails?.favoriteUsers || []] }
//         }
//       },
//       {
//         $lookup: {
//           from: "reviews",
//           let: { user: "$_id" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: { $eq: ["$taskUser", "$$user"] }
//               }
//             }
//           ],
//           as: "taskReviewData",
//         },
//       },

//       {
//         $addFields: {
//           totalReview: { $size: "$taskReviewData" }
//         }
//       },
//       { $project: { name: 1, email: 1, skills: 1, profileImage: 1, isFavorite: 1, totalReview: 1, rating: 1, profession: 1, isAvailable: 1 } },
//       { $limit: 3 }
//     ]);
//     
//     const newUserArray = bestMatchUserData.map((_data) => { return _data?._id })

//     const otherUserData = await userModel.aggregate([
//       { $match: { _id: { $nin: [...newArray, ...newUserArray, userDetails._id] }, isProfileComplete: true } },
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
//           from: "timeslots",
//           localField: "userTimeSlots",
//           foreignField: "_id",
//           as: "userTimeSlots",
//           pipeline: [
//             {
//               $match: {
//                 slot_date: {
//                   $eq: new Date(startDate)
//                 },
//               }
//             }
//           ]
//         },
//       },
//       { $unset: ["refreshToken", "password", "reviews"] },
//       {
//         $addFields: {
//           isAvailable: {
//             $anyElementTrue: {
//               $map: {
//                 input: "$userTimeSlots",
//                 as: "slot",
//                 in: {
//                   $anyElementTrue: {
//                     $map: {
//                       input: "$$slot.slots_time",
//                       as: "time",
//                       in: {
//                         $and: [
//                           {
//                             $eq: ["$$slot.slot_date", new Date(startDate)]
//                           },
//                           {
//                             $lte: [
//                               { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.start_time" } } },
//                               currentTime
//                             ]
//                           },
//                           {
//                             $gte: [
//                               { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.end_time" } } },
//                               currentTime
//                             ]
//                           }
//                         ]
//                       }
//                     }
//                   }
//                 }
//               }
//             }
//           },
//           isFavorite: true
//         }
//       },
//       { $project: { distanceInKilometers: 0, favoriteTasks: 0, notIntrested: 0 } },
//       {
//         $addFields: {
//           isFavorite: { $in: ["$_id", userDetails?.favoriteUsers || []] }
//         }
//       },
//       {
//         $lookup: {
//           from: "reviews",
//           let: { user: "$_id" },
//           pipeline: [
//             {
//               $match: {
//                 $expr: { $eq: ["$taskUser", "$$user"] }
//               }
//             }
//           ],
//           as: "taskReviewData",
//         },
//       },

//       {
//         $addFields: {
//           totalReview: { $size: "$taskReviewData" }
//         }
//       },
//       { $project: { name: 1, email: 1, skills: 1, profileImage: 1, isFavorite: 1, totalReview: 1, rating: 1, profession: 1, isAvailable: 1 } },
//       { $limit: 3 }
//     ]);

//     res.status(200).json({
//       status: true,
//       message: "Get all user successfully",
//       data: { nearBy: nearByUserData, bestMatch: bestMatchUserData, other: otherUserData },
//     });
//   } catch (error) {
//     console.log("getProfile--error===>", error);
//     res.status(500).json({ status: false, error: error.message });
//   }
// };



exports.getHomeUser = async (req, res) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */

    /* #swagger.parameters['latitude'] = {
          in: 'query',
          type: 'string',
          required: false
    } */
    /* #swagger.parameters['longitude'] = {
          in: 'query',
          type: 'string',
          required: false
    } */

    const userId = req.user._id;
    const longitude = req.query.longitude;
    const latitude = req.query.latitude;
    const userDetails = await this.findUserById(userId, res);
    console.log(userDetails._id, "========= userDetails._id  =======");
    const userCoordinate = [+longitude, +latitude]
    const startDate = moment().startOf("day").format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');
    const currentTime = moment().utc().format("HH:mm");
    
    // Enhanced review lookup pipeline
    const reviewLookupPipeline = [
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
                    { $ne: [{ $toObjectId: "$user" }, "$$userId"] } // Skip self-reviews
                  ]
                }
              }
            }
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
              null
            ]
          }
        }
      }
    ];

    const nearByUserData = await userModel.aggregate([
      {
        $geoNear: {
          near: {
            type: "Point",
            coordinates: userCoordinate,
          },
          distanceField: "distance",
          spherical: true,
          minDistance: 0,
          maxDistance: Infinity,
        },
      },
      {
        $addFields: {
          distanceInKilometers: { $divide: ["$distance", 1000], },
        },
      },
      { $sort: { distanceInKilometers: 1 } },
      { $limit: 3 },
      { $match: { _id: { $nin: [userDetails._id] }, isProfileComplete: true } },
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
          from: "timeslots",
          localField: "userTimeSlots",
          foreignField: "_id",
          as: "userTimeSlots",
          pipeline: [
            {
              $match: {
                slot_date: {
                  $eq: new Date(startDate)
                },
              }
            }
          ]

        },
      },
      {
        $addFields: {
          isAvailable: {
            $anyElementTrue: {
              $map: {
                input: "$userTimeSlots",
                as: "slot",
                in: {
                  $anyElementTrue: {
                    $map: {
                      input: "$$slot.slots_time",
                      as: "time",
                      in: {
                        $and: [
                          {
                            $eq: ["$$slot.slot_date", new Date(startDate)]
                          },
                          {
                            $lte: [
                              { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.start_time" } } },
                              currentTime
                            ]
                          },
                          {
                            $gte: [
                              { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.end_time" } } },
                              currentTime
                            ]
                          }
                        ]
                      }
                    }
                  }
                }
              }
            }
          },
        }
      },
      { $unset: ["refreshToken", "password", "reviews"] },
      { $project: { distanceInKilometers: 0, favoriteTasks: 0, notIntrested: 0 } },
      {
        $addFields: {
          isFavorite: { $in: ["$_id", userDetails?.favoriteUsers || []] }
        }
      },
      ...reviewLookupPipeline,
      { $project: { name: 1, email: 1, skills: 1, profileImage: 1, isFavorite: 1, totalReview: 1, averageRating: 1, rating: 1, profession: 1, isAvailable: 1 } },
    ]);
    
    const newArray = nearByUserData.map((_data) => { return _data?._id })
    const bestMatchUserData = await userModel.aggregate([
      { $match: { $and: [{ _id: { $nin: [userDetails._id] } }, { skills: { $in: userDetails.skills } }, { isProfileComplete: true }] } },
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
          from: "timeslots",
          localField: "userTimeSlots",
          foreignField: "_id",
          as: "userTimeSlots",
          pipeline: [
            {
              $match: {
                slot_date: {
                  $eq: new Date(startDate)
                },
              }
            }
          ]
        },
      },
      {
        $addFields: {
          isAvailable: {
            $anyElementTrue: {
              $map: {
                input: "$userTimeSlots",
                as: "slot",
                in: {
                  $anyElementTrue: {
                    $map: {
                      input: "$$slot.slots_time",
                      as: "time",
                      in: {
                        $and: [
                          {
                            $eq: ["$$slot.slot_date", new Date(startDate)]
                          },
                          {
                            $lte: [
                              { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.start_time" } } },
                              currentTime
                            ]
                          },
                          {
                            $gte: [
                              { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.end_time" } } },
                              currentTime
                            ]
                          }
                        ]
                      }
                    }
                  }
                }
              }
            }
          },
          isFavorite: true
        }
      },
      { $unset: ["refreshToken", "password", "reviews"] },
      { $project: { distanceInKilometers: 0, favoriteTasks: 0, notIntrested: 0 } },
      {
        $addFields: {
          isFavorite: { $in: ["$_id", userDetails?.favoriteUsers || []] }
        }
      },
      ...reviewLookupPipeline,
      { $project: { name: 1, email: 1, skills: 1, profileImage: 1, isFavorite: 1, totalReview: 1, averageRating: 1, rating: 1, profession: 1, isAvailable: 1 } },
      { $limit: 3 }
    ]);
    
    const newUserArray = bestMatchUserData.map((_data) => { return _data?._id })

    const otherUserData = await userModel.aggregate([
      { $match: { _id: { $nin: [...newArray, ...newUserArray, userDetails._id] }, isProfileComplete: true } },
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
          from: "timeslots",
          localField: "userTimeSlots",
          foreignField: "_id",
          as: "userTimeSlots",
          pipeline: [
            {
              $match: {
                slot_date: {
                  $eq: new Date(startDate)
                },
              }
            }
          ]
        },
      },
      { $unset: ["refreshToken", "password", "reviews"] },
      {
        $addFields: {
          isAvailable: {
            $anyElementTrue: {
              $map: {
                input: "$userTimeSlots",
                as: "slot",
                in: {
                  $anyElementTrue: {
                    $map: {
                      input: "$$slot.slots_time",
                      as: "time",
                      in: {
                        $and: [
                          {
                            $eq: ["$$slot.slot_date", new Date(startDate)]
                          },
                          {
                            $lte: [
                              { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.start_time" } } },
                              currentTime
                            ]
                          },
                          {
                            $gte: [
                              { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.end_time" } } },
                              currentTime
                            ]
                          }
                        ]
                      }
                    }
                  }
                }
              }
            }
          },
          isFavorite: true
        }
      },
      { $project: { distanceInKilometers: 0, favoriteTasks: 0, notIntrested: 0 } },
      {
        $addFields: {
          isFavorite: { $in: ["$_id", userDetails?.favoriteUsers || []] }
        }
      },
      ...reviewLookupPipeline,
      { $project: { name: 1, email: 1, skills: 1, profileImage: 1, isFavorite: 1, totalReview: 1, averageRating: 1, rating: 1, profession: 1, isAvailable: 1 } },
      { $limit: 3 }
    ]);
    console.log(nearByUserData, "========= nearByUserData  =======");
    console.log(bestMatchUserData, "========= bestMatchUserData  =======");
    console.log(otherUserData, "========= otherUserData  =======");
    res.status(200).json({
      status: true,
      message: "Get all user successfully",
      data: { nearBy: nearByUserData, bestMatch: bestMatchUserData, other: otherUserData },
    });
  } catch (error) {
    console.log("getProfile--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.getAllUser = async (req, res) => {
  try {
    // #swagger.tags = ['Users']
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
                        page: {
                            type: "number",
                            required: false
                        },
                        limit: {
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


    const userId = req.user._id;
    const { search, skillType, rating, sortBy, latitude, longitude, page, limit } = req.body;
    const userDetails = await this.findUserById(userId, res);
    console.log(userDetails._id, "========= userDetails._id  =======");
    const startDate = moment().startOf("day").format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');
    const currentTime = moment().utc().format("HH:mm");

    console.log(currentTime, "============ currentTime =============");


    const query = [
      { $match: { _id: { $nin: [userDetails._id] }, isProfileComplete: true, $or: [{ name: RegExp(search, "i") }, { email: RegExp(search, "i") }] } },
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
          from: "timeslots",
          localField: "userTimeSlots",
          foreignField: "_id",
          as: "userTimeSlots",
          pipeline: [
            {
              $match: {
                slot_date: {
                  $eq: new Date(startDate)
                },
              }
            }
          ]
        },
      },
      {
        $addFields: {
          isAvailable: {
            $anyElementTrue: {
              $map: {
                input: "$userTimeSlots",
                as: "slot",
                in: {
                  $anyElementTrue: {
                    $map: {
                      input: "$$slot.slots_time",
                      as: "time",
                      in: {
                        $and: [
                          {
                            $eq: ["$$slot.slot_date", new Date(startDate)]
                          },
                          {
                            $lte: [
                              { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.start_time" } } },
                              currentTime
                            ]
                          },
                          {
                            $gte: [
                              { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.end_time" } } },
                              currentTime
                            ]
                          }
                        ]
                      }
                    }
                  }
                }
              }
            }
          }
        }
      },

      { $unset: ["refreshToken", "password", "reviews"] },
      { $project: { distanceInKilometers: 0, favoriteTasks: 0, notIntrested: 0 } },
      {
        $addFields: {
          isFavorite: { $in: ["$_id", userDetails?.favoriteUsers || []] }
        }
      },
      {
        $lookup: {
          from: "reviews",
          let: { user: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$taskUser", "$$user"] }
              }
            }
          ],
          as: "taskReviewData",
        },
      },

      {
        $addFields: {
          totalReview: { $size: "$taskReviewData" },
          averageRating: {
            $cond: [
              { $gt: [{ $size: "$taskReviewData" }, 0] },
              { $avg: "$taskReviewData.rating" },
              null
            ]
          }
        }
      },
      { $project: { name: 1, email: 1, skills: 1, profileImage: 1, isFavorite: 1, totalReview: 1, averageRating: 1, rating: 1, profession: 1, isAvailable: 1, distance: 1 } }
    ]


    if (latitude && longitude) {
      const userCoordinate = [+longitude, +latitude]

      query.unshift(
        {
          $geoNear: {
            near: {
              type: "Point",
              coordinates: userCoordinate,
            },
            distanceField: "distance",
            spherical: true,
            minDistance: 0,
          },
        },
        {
          $addFields: {
            distanceInKilometers: { $divide: ["$distance", 1000] }
          }
        }
      )
    }


    const shortData = {};
    if (sortBy == "new") {
      // query.push({ $sort: { createdAt: -1 } });
      shortData.createdAt = -1;
    }
    if (sortBy == "popular") {
      shortData.totalTaskReview = -1;
    }
    if (sortBy == "mostSearch") {
      shortData.searchCount = -1;
    }
    if (sortBy == "nearBy") {
      shortData.distance = 1;
    }

    if (sortBy == "bestMatch" && skillType?.length === 0) {
      query.unshift({ $match: { skills: { $in: userDetails.skills } } });
    }
    if (skillType?.length > 0 && sortBy !== "bestMatch") {
      const newSkill = skillType.map((_data) => { return new mongoose.Types.ObjectId(_data) })
      query.unshift({
        $match: { skills: { $in: newSkill } },
      });
    }
    if (skillType?.length > 0 && sortBy == "bestMatch") {
      const newSkill = skillType.map((_data) => { return new mongoose.Types.ObjectId(_data) })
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

    const [totalUser] = await userModel.aggregate(query).count("totalUser");

    if (page && limit) {
      query.push({ $skip: (+page - 1) * +limit }, { $limit: +limit })
    }

    const userData = await userModel.aggregate(query);

    res.status(200).json({
      status: true,
      message: "Get all user successfully",
      data: userData,
      total: totalUser?.totalUser || 0,
    });
  } catch (error) {
    console.log("getProfile--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.favoriteAndUnFavorite = async (req, res, next) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false
    /*  #swagger.parameters['userId'] = {
            in: 'query',
            type: 'string',
            required: true
    } */

    const userId = req.user._id;
    const favoriteUserId = req.query.userId;

    const userDetails = await this.findUserById(userId, res);
    if (!userId) {
      res.status(404).json({ status: false, message: "Please select user" });
    }

    const checkUserFavorite = await userModel.findOne({
      _id: userDetails?._id,
      favoriteUsers: { $in: [favoriteUserId] },
    });
    var message;
    if (checkUserFavorite) {
      await userModel.findOneAndUpdate(
        { _id: userDetails?._id },
        { $pull: { favoriteUsers: favoriteUserId } },
        { new: true }
      );
      message = "User remove from favorite";
    } else {
      await userModel.findOneAndUpdate(
        { _id: userDetails?._id },
        { $push: { favoriteUsers: favoriteUserId } },
        { new: true }
      );
      message = "User added in Favorite";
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
// exports.getProfile = async (req, res) => {
//   try {
//     // #swagger.tags = ['Users']
//     // #swagger.autoBody = false
//     /* #swagger.security = [{
//           "bearerAuth": []
//     }] */

//     /*  #swagger.parameters['userId'] = {
//    in: 'query',
//    type: 'string',
//    required: true
// } */
//     const startDate = moment().startOf("day").format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');
//     const userId = req.user._id;

//     const userDetails = await this.findUserById(userId, res);

//     const [userData] = await userModel.aggregate([
//       { $match: { _id: new mongoose.Types.ObjectId(req.query.userId) } },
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
//           from: "timeslots",
//           localField: "userTimeSlots",
//           foreignField: "_id",
//           as: "userTimeSlots",
//           pipeline: [
//             {
//               $match: {
//                 slot_date: {
//                   $gte: new Date(startDate)
//                 },
//               }
//             }
//           ]
//         },
//       },
//       {
//         $lookup: {
//           let: { userId: "$_id" },
//           from: "reviews",
//           pipeline: [
//             { $match: { $expr: { $eq: ["$taskUser", "$$userId"] } } },
//           ],
//           as: "reviews",
//         },
//       },
//       {
//         $addFields: {
//           totalReview: { $size: "$reviews" },
//           isFavorite: { $in: ["$_id", userDetails?.favoriteUsers || []] },
//           isStarUser: { $in: ["$_id", userDetails?.starUser || []] },
//           isMarkUnRead: { $in: ["$_id", userDetails?.markUnRead || []] }
//         },
//       },
//       { $unset: ["refreshToken", "password", "reviews"] },
//       { $project: { favoriteUsers: 0, notIntrested: 0, favoriteTasks: 0 } }
//     ]);

//     const review = await reviewModel.findOne({ taskUser: req.query.userId }).sort({ createdAt: -1 }).select("-taskUser").populate({ path: "task user", select: "name profileImage title description rating" })

//     res.status(200).json({
//       status: true,
//       message: "Profile update successfully",
//       data: userData,
//       review: review || {}
//     });
//   } catch (error) {
//     console.log("getProfile--error===>", error);
//     res.status(500).json({ status: false, error: error.message });
//   }
// };



exports.getProfile = async (req, res) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */

    /*  #swagger.parameters['userId'] = {
   in: 'query',
   type: 'string',
   required: true
} */
    const startDate = moment().startOf("day").format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');
    const userId = req.user._id;
    const profileUserId = req.query.userId;
    const userDetails = await this.findUserById(userId, res);

    // Enhanced review lookup pipeline for single user
    const reviewLookupPipeline = [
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
                    { $ne: [{ $toObjectId: "$user" }, "$$userId"] } // Skip self-reviews
                  ]
                }
              }
            }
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
              null
            ]
          }
        }
      }
    ];

    const [userData] = await userModel.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(profileUserId) } },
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
          from: "timeslots",
          localField: "userTimeSlots",
          foreignField: "_id",
          as: "userTimeSlots",
          pipeline: [
            {
              $match: {
                slot_date: {
                  $gte: new Date(startDate)
                },
              }
            }
          ]
        },
      },
      ...reviewLookupPipeline,
      {
        $addFields: {
          isFavorite: { $in: ["$_id", userDetails?.favoriteUsers || []] },
          isStarUser: { $in: ["$_id", userDetails?.starUser || []] },
          isMarkUnRead: { $in: ["$_id", userDetails?.markUnRead || []] }
        },
      },
      { $unset: ["refreshToken", "password", "reviewData"] },
      { $project: { favoriteUsers: 0, notIntrested: 0, favoriteTasks: 0 } }
    ]);

    // Count task requests for tasks CREATED by this user (as user)
    const createdCompleteRequestCount = await taskRequestModel.countDocuments({
      user: profileUserId,
      status: "complete"
    });
    const createdCancelRequestCount = await taskRequestModel.countDocuments({
      user: profileUserId,
      status: "cancel"
    });

    // Count task requests for tasks ASSIGNED to this user (as toUser)
    const assignedCompleteRequestCount = await taskRequestModel.countDocuments({
      toUser: profileUserId,
      status: "complete"
    });
    const assignedCancelRequestCount = await taskRequestModel.countDocuments({
      toUser: profileUserId,
      status: "cancel"
    });

    // Get latest review for this user
    const review = await reviewModel.findOne({ taskUser: profileUserId }).sort({ createdAt: -1 }).select("-taskUser").populate({ path: "task user", select: "name profileImage title description rating" })
    console.log(review, "========= review  =======");
    console.log(createdCompleteRequestCount, "========= createdCompleteRequestCount  =======");
    console.log(createdCancelRequestCount, "========= createdCancelRequestCount  =======");
    console.log(assignedCompleteRequestCount, "========= assignedCompleteRequestCount  =======");
    console.log(assignedCancelRequestCount, "========= assignedCancelRequestCount  =======");
    
    res.status(200).json({
      status: true,
      message: "Profile update successfully",
      data: userData,
      review: review || {},
      assignedTasks: {
        complete: createdCompleteRequestCount,
        cancel: createdCancelRequestCount
      },
      createdTasks: {
        complete: assignedCompleteRequestCount,
        cancel: assignedCancelRequestCount
      }
    });
   
  } catch (error) {
    console.log("getProfile--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.getFavoriteUser = async (req, res) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */

    /*  #swagger.parameters['userId'] = {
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

    const { userId, page, limit } = req.query;

    const startDate = moment().startOf("day").format('YYYY-MM-DDTHH:mm:ss.SSS[Z]');
    const currentTime = moment().utc().format("HH:mm");

    const userDetails = await this.findUserById(userId, res);
    // Enhanced review lookup pipeline for favorite users (same as getProfile)
    const reviewLookupPipeline = [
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
                    { $ne: [{ $toObjectId: "$user" }, "$$userId"] } // Skip self-reviews
                  ]
                }
              }
            }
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
              null
            ]
          }
        }
      }
    ];
    const query = [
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
          from: "timeslots",
          localField: "userTimeSlots",
          foreignField: "_id",
          as: "userTimeSlots",
          pipeline: [
            {
              $match: {
                slot_date: {
                  $eq: new Date(startDate)
                },
              }
            }
          ]
        },
      },
      {
        $addFields: {
          isAvailable: {
            $anyElementTrue: {
              $map: {
                input: "$userTimeSlots",
                as: "slot",
                in: {
                  $anyElementTrue: {
                    $map: {
                      input: "$$slot.slots_time",
                      as: "time",
                      in: {
                        $and: [
                          {
                            $eq: ["$$slot.slot_date", new Date(startDate)]
                          },
                          {
                            $lte: [
                              { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.start_time" } } },
                              currentTime
                            ]
                          },
                          {
                            $gte: [
                              { $dateToString: { format: "%H:%M", date: { $toDate: "$$time.end_time" } } },
                              currentTime
                            ]
                          }
                        ]
                      }
                    }
                  }
                }
              }
            }
          },
          isFavorite: true
        }
      },
      ...reviewLookupPipeline,
      { $unset: ["refreshToken", "password", "reviewData"] },
      { $project: { favoriteUsers: 0, notIntrested: 0, userTimeSlots: 0, favoriteTasks: 0 } }
    ]
    const [total] = await userModel.aggregate([
      { $match: { _id: userDetails?._id } },
      {
        $lookup: {
          from: "users",
          localField: "favoriteUsers",
          foreignField: "_id",
          as: "favoriteUsers",
          pipeline: query
        }
      },
    ]);
    if (page && limit) {
      query.push({ $skip: (+page - 1) * +limit }, { $limit: +limit })
    }

    const [userData] = await userModel.aggregate([
      { $match: { _id: userDetails?._id } },
      {
        $lookup: {
          from: "users",
          localField: "favoriteUsers",
          foreignField: "_id",
          as: "favoriteUsers",
          pipeline: query
        }
      },
    ]);

    res.status(200).json({
      status: true,
      message: "Profile update successfully",
      data: userData?.favoriteUsers,
      total: total?.favoriteUsers?.length || 0
    });
  } catch (error) {
    console.log("getProfile--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.getTopSearchData = async (req, res) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */

    /* #swagger.parameters['latitude'] = {
          in: 'query',
          type: 'string',
          required: false
    } */
    /* #swagger.parameters['longitude'] = {
          in: 'query',
          type: 'string',
          required: false
    } */

    const userId = req.user._id;
    const longitude = req.query.longitude;
    const latitude = req.query.latitude;
    const userDetails = await this.findUserById(userId, res);
    console.log(userDetails._id, "========= userDetails._id  =======");
    const userCoordinate = [+longitude, +latitude]
    const nearByUserData = await userModel.aggregate([
      {
        $geoNear: {
          near: {
            type: "Point",
            coordinates: userCoordinate,
          },
          distanceField: "distance",
          spherical: true,
          minDistance: 0,
          maxDistance: Infinity,
        },
      },
      {
        $addFields: {
          distanceInKilometers: { $divide: ["$distance", 1000], },
        },
      },
      { $sort: { distanceInKilometers: 1 } },
      { $limit: 2 },
      { $match: { _id: { $nin: [userDetails._id] } } },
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
          from: "timeslots",
          localField: "userTimeSlots",
          foreignField: "_id",
          as: "userTimeSlots",
        },
      },
      { $unset: ["refreshToken", "password", "reviews"] },
      { $project: { distanceInKilometers: 0, favoriteTasks: 0, notIntrested: 0 } },
      {
        $addFields: {
          isFavorite: { $in: ["$_id", userDetails?.favoriteUsers || []] }
        }
      },
      {
        $lookup: {
          from: "reviews",
          let: { user: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$taskUser", "$$user"] }
              }
            }
          ],
          as: "taskReviewData",
        },
      },

      {
        $addFields: {
          totalReview: { $size: "$taskReviewData" }
        }
      },
      { $project: { name: 1, email: 1, skills: 1, profileImage: 1, isFavorite: 1, totalReview: 1, rating: 1, profession: 1 } },
    ]);
    const topUserData = await userModel.aggregate([
      { $match: { $and: [{ _id: { $nin: [userDetails._id] } }] } },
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
          from: "timeslots",
          localField: "userTimeSlots",
          foreignField: "_id",
          as: "userTimeSlots",
        },
      },
      { $unset: ["refreshToken", "password", "reviews"] },
      { $project: { distanceInKilometers: 0, favoriteTasks: 0, notIntrested: 0 } },
      {
        $addFields: {
          isFavorite: { $in: ["$_id", userDetails?.favoriteUsers || []] }
        }
      },
      {
        $lookup: {
          from: "reviews",
          let: { user: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$taskUser", "$$user"] }
              }
            }
          ],
          as: "taskReviewData",
        },
      },
      {
        $addFields: {
          totalReview: { $size: "$taskReviewData" }
        }
      },
      { $project: { name: 1, email: 1, skills: 1, profileImage: 1, isFavorite: 1, totalReview: 1, rating: 1, profession: 1 } },
      { $sort: { searchCount: -1 } },
      { $limit: 2 }
    ]);

    res.status(200).json({
      status: true,
      message: "Get all user successfully",
      data: { nearBy: nearByUserData, topUser: topUserData },
    });
  } catch (error) {
    console.log("getProfile--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.updateSearchCount = async (req, res) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false

    /* #swagger.parameters['userId'] = {
          in: 'query',
          type: 'string',
          required: false
    } */
    const userId = req.query.userId;
    const userDetails = await this.findUserById(userId, res);

    await userModel.findOneAndUpdate({ _id: userDetails._id }, { $inc: { searchCount: 1 } }, { new: true })

    res.status(200).json({
      status: true,
      message: "Search count update successfully",
    });
  } catch (error) {
    console.log("updateSearchCount--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
}

exports.updateReadMessage = async (req, res) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false

    /* #swagger.parameters['userId'] = {
          in: 'query',
          type: 'string',
          required: false
    } */
    const userId = req.user._id;
    const id = req.query.userId;

    // Validate that id is not empty or undefined
    if (!id || id.trim() === '') {
      return res.status(400).json({
        status: false,
        message: "userId is required and cannot be empty"
      });
    }

    await chatModel.updateMany({ toUser: userId, fromUser: id, isToRead: false }, { isToRead: true })
    await chatModel.updateMany({ toUser: id, fromUser: userId, isFromRead: false }, { isFromRead: true })
    await userModel.findOneAndUpdate({ _id: userId }, { $pull: { markUnRead: id } })

    res.status(200).json({
      status: true,
      message: "Read flag update successfully",
    });
  } catch (error) {
    console.log("updateSearchCount--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
}

exports.markRead = async (req, res) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false

    /* #swagger.parameters['userId'] = {
          in: 'query',
          type: 'string',
          required: false
    } */
    const userId = req.user._id;
    const id = req.query.userId;
    
    // Validate that id is not empty or undefined
    if (!id || id.trim() === '') {
      return res.status(400).json({
        status: false,
        message: "userId is required and cannot be empty"
      });
    }
    
    const updatedData = await userModel.findOneAndUpdate({ _id: userId }, { $push: { markUnRead: id } }, { new: true })
    console.log(updatedData, "======= updatedData ========");

    res.status(200).json({
      status: true,
      message: "Mark flag update successfully",
    });
  } catch (error) {
    console.log("updateSearchCount--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
}

exports.getChatHistory = async (req, res) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */

    /*  #swagger.parameters['id'] = {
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

    const { id, page, limit } = req.query;
    const userId = req.user._id;
    const query = [
      {
        $match: {
          $or: [{ $and: [{ toUser: new mongoose.Types.ObjectId(userId) }, { fromUser: new mongoose.Types.ObjectId(id) }] }, { $and: [{ fromUser: new mongoose.Types.ObjectId(userId) }, { toUser: new mongoose.Types.ObjectId(id) }] }], deleteFor: { $nin: [new mongoose.Types.ObjectId(userId)] }
        }
      },
      { $lookup: { from: "users", foreignField: "_id", localField: "toUser", as: "toUser", pipeline: [{ $project: { name: 1, email: 1, profileImage: 1 } }] } },
      { $lookup: { from: "users", foreignField: "_id", localField: "fromUser", as: "fromUser", pipeline: [{ $project: { name: 1, email: 1, profileImage: 1 } }] } },
      {
        $lookup: {
          from: "taskrequests", foreignField: "_id", localField: "reqId", as: "reqId", pipeline: [{
            $lookup: {
              from: "tasks", foreignField: "_id", localField: "task", as: "task", pipeline: [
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
                    pipeline: [{ $project: { subCategory: 0 } }]
                  },
                },
                { $unwind: "$type" },
                {
                  $lookup: {
                    from: "taskrequests",
                    let: { taskId: { $toObjectId: "$_id" }, userId: { $toObjectId: `${userId}` } },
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
                      }
                    ],
                    as: "requestedTaskData",
                  },
                },

                { $project: { notinterestedData: 0, taskReviewData: 0, searchCount: 0, rating: 0 } }
              ]
            },
          },
          { $unwind: { path: "$task", preserveNullAndEmptyArrays: true } },
          {
            $addFields: {
              isRequestedByMe: { $gt: [{ $size: "$task.requestedTaskData" }, 0] },
            }
          },
          { $project: { task: 1, status: 1, isRequestedByMe: 1 } },
          ]
        }
      },
      { $unwind: { path: "$toUser", preserveNullAndEmptyArrays: true } },
      { $unwind: { path: "$fromUser", preserveNullAndEmptyArrays: true } },
      { $unwind: { path: "$reqId", preserveNullAndEmptyArrays: true } },
      { $project: { "reqId.task.requestedTaskData": 0 } },
      { $sort: { createdAt: -1 } }
    ]
    const [totalChat] = await chatModel.aggregate(query).count("totalChat");
    if (limit && page) {
      query.push({ $skip: (+page - 1) * +limit }, { $limit: +limit })
    }
    const userChatData = await chatModel.aggregate(query)

    res.status(200).json({
      status: true,
      message: "Get chat history successfully",
      data: userChatData,
      total: totalChat?.totalChat || 0
    });
  } catch (error) {
    console.log("getProfile--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.getChatInboxList = async (req, res) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */

    /*  #swagger.parameters['id'] = {
    in: 'query',
    type: 'string',
    required: true
    } */
    /*  #swagger.parameters['isStar'] = {
    in: 'query',
    type: 'string',
    required: false
    } */
    /*  #swagger.parameters['isUnRead'] = {
    in: 'query',
    type: 'string',
    required: false
    } */


    const { id, isStar, isUnRead } = req.query;
    const userId = id;
    const filterObject = { $and: [{}] }
    if (isStar === 'true') {
      filterObject.$and.push({ isStarUser: true })
    }
    if (isUnRead === 'true') {
      filterObject.$and.push({ isMarkUnRead: true })
    }
    const currentUser = await userModel.findOne({ _id: userId })
    const chatListData = await chatModel.aggregate([
      {
        $match: { $or: [{ toUser: new mongoose.Types.ObjectId(userId) }, { fromUser: new mongoose.Types.ObjectId(userId) }] }
      },
      {
        $sort: { createdAt: -1 }  // Sort messages by latest
      },
      {
        $group: {
          _id: { $cond: [{ $eq: ["$toUser", new mongoose.Types.ObjectId(userId)] }, "$fromUser", "$toUser"] },
          lastMessage: { $first: { $cond: [{ $in: [new mongoose.Types.ObjectId(userId), { $ifNull: ["$deleteFor", []] }] }, "", "$message"] } },
          lastMessageType: { $first: { $cond: [{ $in: [new mongoose.Types.ObjectId(userId), { $ifNull: ["$deleteFor", []] }] }, "", "$type"] } },
          lastMessageTime: { $first: { $cond: [{ $in: [new mongoose.Types.ObjectId(userId), { $ifNull: ["$deleteFor", []] }] }, "", "$createdAt"] } },
          unreadCount: { $sum: { $cond: [{ $or: [{ $and: [{ $eq: ["$toUser", new mongoose.Types.ObjectId(userId)] }, { $eq: ["$isToRead", false] }] },] }, 1, 0] } }
        }
      },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user",
          pipeline: [
            {
              $addFields: {
                isStarUser: { $in: ["$_id", currentUser?.starUser || []] },
                isMarkUnRead: { $in: ["$_id", currentUser?.markUnRead || []] }
              }
            },
          ]
        }
      },
      {
        $unwind: "$user"
      },
      {
        $project: {
          _id: "$user._id",
          name: "$user.name",
          profileImage: "$user.profileImage",
          isStarUser: "$user.isStarUser",
          isMarkUnRead: "$user.isMarkUnRead",
          lastMessageType: 1,
          lastMessage: 1,
          lastMessageTime: 1,
          unreadCount: 1,

        }
      },
      { $match: filterObject },
      {
        $sort: { lastMessageTime: -1 }
      }

    ]);

    res.status(200).json({
      status: true,
      message: "Get chat inbox list successfully",
      data: chatListData
    });
  } catch (error) {
    console.log("getProfile--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.timeslot_expire_date_delete = async () => {
  const currentDate = new Date()
  const curtDate = currentDate.toISOString().split("T")[0]

  const findOldRecord = await userTimeSlotModel.find({ $expr: { $lt: [{ $dateToString: { format: "%Y-%m-%d", date: "$slot_date" } }, curtDate] } })
  console.log("findOldRecord====>", findOldRecord?.length);

  if (findOldRecord?.length > 0) {
    await userTimeSlotModel.deleteMany({ $expr: { $lt: [{ $dateToString: { format: "%Y-%m-%d", date: "$slot_date" } }, curtDate] } })
    console.log("====== Expire TimeSlots Deleted ======");
  } else {
    console.log("====== Expire TimeSlots Not Found ======");
  }
}

exports.starAndUnStarUser = async (req, res, next) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false
    /*  #swagger.parameters['userId'] = {
            in: 'query',
            type: 'string',
            required: true
    } */

    const userId = req.user._id;
    const startUserId = req.query.userId;

    const userDetails = await this.findUserById(userId, res);
    if (!userId) {
      res.status(404).json({ status: false, message: "Please select user" });
    }

    const checkUserFavorite = await userModel.findOne({ _id: userDetails?._id, starUser: { $in: [startUserId] }, });
    var message;
    if (checkUserFavorite) {
      await userModel.findOneAndUpdate({ _id: userDetails?._id }, { $pull: { starUser: startUserId } }, { new: true });
      message = "User remove from star";
    } else {
      await userModel.findOneAndUpdate({ _id: userDetails?._id }, { $push: { starUser: startUserId } }, { new: true });
      message = "User added in star";
    }

    res.status(200).json({
      status: true,
      message: message,
    });
  } catch (error) {
    console.log("star--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.deleteMessage = async (req, res, next) => {
  try {
    // #swagger.tags = ['Users']
    // #swagger.autoBody = false
    /* #swagger.security = [{
          "bearerAuth": []
    }] */
    // #swagger.autoQuery = false
    /*  #swagger.parameters['userId'] = {
            in: 'query',
            type: 'string',
            required: true
    } */

    const userId = req.user._id;
    const id = req.query.userId;

    const userDetails = await this.findUserById(id, res);
    if (!userId) {
      res.status(404).json({ status: false, message: "Please select user" });
    }
    await chatModel.updateMany({ $and: [{ toUser: userId, fromUser: id }, { deleteFor: { $nin: [userId] } }] }, { $push: { deleteFor: userId } }, { new: true });
    await chatModel.updateMany({ $and: [{ toUser: id, fromUser: userId }, { deleteFor: { $nin: [userId] } }] }, { $push: { deleteFor: userId } }, { new: true });


    res.status(200).json({
      status: true,
      message: "Delete chat successfully",
    });
  } catch (error) {
    console.log("star--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};
/* ---------- functions ------- */
exports.findUserById = async (userId, res) => {
  const user = await userModel.findById(userId);
  if (!user) return res.status(404).json({ message: "user Not Found" });
  return user;
};


