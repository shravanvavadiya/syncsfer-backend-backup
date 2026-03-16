const express = require("express");
const router = express.Router();
const { taskCreate, myTaskList, favoriteAndUnFavorite, userFavoriteTaskList, allTaskList, unLikeAndLike, topSearchTask, updateSearchCount, requestTask, updateTaskRequest, taskDetails, getManageTask, getManageTaskRequest, requestCancelOrCompleteTask, updateRequestCancelOrCompleteTask, manageTaskDetails, getGroupMessage, getManageTaskById, getManageTaskByTaskId, getManageTaskRequestTaskId } = require("../controllers/taskController");
const authVerify = require("../service/authValidation");
const { upload } = require("../service/s3Upload");

router.post("/create", authVerify, taskCreate)
router.get("/get/myTask", authVerify, myTaskList)
router.post("/favorite", authVerify, favoriteAndUnFavorite)
router.post("/notInterested", authVerify, unLikeAndLike)
router.get("/user/favorite/taskList", authVerify, userFavoriteTaskList)
router.post("/list", authVerify, allTaskList)
router.post("/taskDetails", authVerify, taskDetails)
router.get("/topTaskList", authVerify, topSearchTask)
router.patch("/updateSearchCount", authVerify, updateSearchCount)
router.post("/sendTaskRequest", authVerify, requestTask)
router.post("/updateTaskRequest", authVerify, updateTaskRequest)

router.post("/getManageTaskRequest", authVerify, getManageTaskRequest)   // getManageTask  chages name 
router.post("/getManageTask", authVerify, getManageTask)  // getManageTaskRequest chages name
router.post("/requestCancelOrCompleteTask", authVerify, upload.array('files', 5), requestCancelOrCompleteTask)
router.post("/updateRequestCancelOrCompleteTask", authVerify, updateRequestCancelOrCompleteTask)
router.post("/manageTaskDetails", authVerify, manageTaskDetails)
router.get("/getGroupMessage", authVerify, getGroupMessage)

// router.get("/getManageTaskById", authVerify, getManageTaskById)
// router.get("/getManageTaskRequestTaskId", authVerify, getManageTaskRequestTaskId)

const taskRoutes = router
module.exports = taskRoutes
