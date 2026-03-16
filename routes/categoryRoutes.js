const express = require("express");
const router = express.Router();
const { createCategory, subCategoryCreate, getAllSkills, skillsCntUpdate } = require("../controllers/categoryControllers");
const authVerify = require("../service/authValidation")

router.post("/create", authVerify, createCategory)
router.post("/subCategory/create", authVerify, subCategoryCreate)
router.get("/getAll/skills", /* authVerify, */ getAllSkills)
router.post("/count/update", authVerify, skillsCntUpdate)

const categoryRoutes = router;
module.exports = categoryRoutes;
