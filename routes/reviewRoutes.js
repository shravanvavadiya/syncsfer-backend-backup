const express = require("express");
const router = express.Router();
const {
  createReview,
  editReview,
  findUserAllReview,
  findUserReviews,
  findExistReview,
  findUsersWhoReviewedMe
} = require("../controllers/reviewControllers");
const authVerify = require("../service/authValidation");

router.post("/create", authVerify, createReview);
router.post("/editReview", authVerify, editReview);
router.get("/user/allReview", authVerify, findUserAllReview);
router.get("/task/findExistReview", authVerify, findExistReview);
router.get("/user/review", authVerify, findUserReviews);
router.get("/user/findUsersWhoReviewedMe", authVerify, findUsersWhoReviewedMe);

const reviewRoutes = router;
module.exports = reviewRoutes;
