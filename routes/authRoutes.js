const express = require("express");
const router = express.Router();
const { signUp, login, verifyOtp, forgotPassword, reSendOtp, verifyGoogleAccessToken, verifyAppleAccessToken, logOut, deleteAccount, googleLogin, updateFcmToken } = require("../controllers/authControllers");
const authVerify = require("../service/authValidation")

router.post("/signUp", signUp);
router.post("/login", login);
router.post("/verifyOtp", verifyOtp);
router.post("/forgotPassword", forgotPassword);
router.post("/reSendOtp", reSendOtp);
router.post("/googleVerify", verifyGoogleAccessToken);
router.post("/appleVerify", verifyAppleAccessToken);
router.post("/logOut", authVerify, logOut);
router.delete("/deleteAccount", authVerify, deleteAccount);
router.post("/updateFcmToken", authVerify, updateFcmToken);

const authRouter = router
module.exports = authRouter