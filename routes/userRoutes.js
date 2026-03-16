const express = require("express");
const router = express.Router();
const { userProfile, editProfile, editUserTimeSlots, getProfile, getAllUser, getHomeUser, favoriteAndUnFavorite, getFavoriteUser, updateSearchCount, getTopSearchData, updateReadMessage, getChatHistory, getChatInboxList, starAndUnStarUser, markRead, deleteMessage } = require("../controllers/userControllers");
const authVerify = require("../service/authValidation");
const { uploadSingleFile } = require("../service/fileUpload");

router.post("/profile", authVerify, uploadSingleFile(), userProfile);
router.post("/editProfile", authVerify, uploadSingleFile(), editProfile);
router.post("/editUser/timeSlots", authVerify, editUserTimeSlots);
router.get("/getHomeUser", authVerify, getHomeUser);
router.get("/getTopSearch", authVerify, getTopSearchData);
router.post("/getAll", authVerify, getAllUser);
router.post("/favorite", authVerify, favoriteAndUnFavorite)
router.get("/getFavoriteUser", authVerify, getFavoriteUser)
router.get("/getProfile", authVerify, getProfile);
router.patch("/updateSearchCount", authVerify, updateSearchCount);
router.patch("/updateReadFlag", authVerify, updateReadMessage);
router.get("/getChatHistory", authVerify, getChatHistory);
router.get("/getChatInboxList", authVerify, getChatInboxList);
router.post("/star", authVerify, starAndUnStarUser)
router.post("/deleteChat", authVerify, deleteMessage)

router.patch("/updateMarkFlag", authVerify, markRead);

const userRoutes = router;
module.exports = userRoutes;
