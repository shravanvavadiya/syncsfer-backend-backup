const userModel = require("../models/userModel");
const categoryModel = require("../models/categoryModel");
const subCategoryModel = require("../models/subCategoryModel");
const { findUserById } = require("./userControllers");

/* ------- interest add api ------- */
exports.createCategory = async (req, res, next) => {
  try {
    // #swagger.autoBody = false
    // #swagger.autoQuery = false

    // #swagger.tags = ['Category']
    /* #swagger.security = [{
            "bearerAuth": []
    }] */
    /*  #swagger.parameters['name'] = {
            in: 'query',
            type: 'string',
            required: true
    } */
    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);

    const name = req.query.name;

    if (userDetails?.role != "Admin") {
      return res.status(400).json({
        status: false,
        message: "Only Admin Can Add interest Category",
      });
    }

    const findCategory = await categoryModel.findOne({ name: name });
    if (findCategory) {
      return res.status(404).json({
        status: false,
        message: "This Category Already Created",
      });
    }

    const create = await categoryModel.create({ name: name });

    res.status(200).json({
      status: true,
      message: "Category Create Successfully",
      data: create,
    });
  } catch (error) {
    console.log("createCategory--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.subCategoryCreate = async (req, res, next) => {
  try {
    // #swagger.autoBody = false
    // #swagger.autoQuery = false

    // #swagger.tags = ['Category']
    /*  #swagger.security = [{
        bearerAuth: []
    }] */
    /*  #swagger.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        $ref: "#/components/schemas/subCategoryCreate"
                    }  
                }
            }
        } 
    */

    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);

    const { name, categoryId } = req.body;

    const findCategory = await this.findCategoryById(categoryId);

    if (userDetails?.role != "Admin") {
      return res.status(400).json({
        status: false,
        message: "Only Admin Can Add sub interest Category",
      });
    }

    const findSubCategory = await subCategoryModel.findOne({ name: name });
    if (findSubCategory) {
      return res.status(404).json({
        status: false,
        message: "This Sub Category Already Created",
      });
    }

    const createSubCategory = await subCategoryModel.create({
      name: name,
      categoryId: categoryId,
    });
    await categoryModel.findByIdAndUpdate(
      findCategory?._id,
      { $push: { subCategory: createSubCategory?._id } },
      { new: true }
    );

    res.status(200).json({
      status: true,
      message: "subCategory Create Successfully",
      data: createSubCategory,
    });
  } catch (error) {
    console.log("createCategory--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.getAllSkills = async (req, res, next) => {
  try {
    // #swagger.autoBody = false
    // #swagger.autoQuery = false

    // #swagger.tags = ['Category']
    /*  #swagger.security = [{
        bearerAuth: []
    }] */
    /*  #swagger.parameters['searchName'] = {
            in: 'query',
            type: 'string',
            required: false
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

    // const userId = req.user._id;
    // const userDetails = await findUserById(userId, res);

    const searchName = req.query.searchName;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    var findAll, totalRecord;
    if (searchName) {
      findAll = await subCategoryModel
        .find({ name: RegExp(searchName, "i") })
        .skip(skip)
        .limit(limit);
      totalRecord = await subCategoryModel.countDocuments();
    } else {
      findAll = await categoryModel
        .find()
        .populate("subCategory")
        .skip(skip)
        .limit(limit);
      totalRecord = await categoryModel.countDocuments();
    }

    res.status(200).json({
      status: true,
      data: findAll,
      totalRecord: totalRecord || 0,
    });
  } catch (error) {
    console.log("getAllInterest--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.skillsCntUpdate = async (req, res, next) => {
  // #swagger.autoBody = false
  // #swagger.autoQuery = false

  // #swagger.tags = ['Category']
  /* #swagger.requestBody = {
          required: true,
          content: {
            "multipart/form-data": {
              schema: {
                type: "object",
                properties: {
                  skills: { type: "string" },
                },
              },
            },
          },
        } 
    */
  try {
    const skills = req.body.skills;

    const searchedData = await subCategoryModel.updateMany(
      { _id: { $in: skills } },
      { $inc: { searchedCnt: 1 } },
      { multi: true }
    );

    res.status(200).json({
      status: true,
      message: "skills count update"
    });
  } catch (error) {
    console.log("getAllInterest--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

/* ----- functions ----- */
exports.findCategoryById = async (categoryId, res) => {
  const findCategory = await categoryModel.findById(categoryId);
  if (!findCategory)
    return res.status(404).json({ status: false, message: "Category Not Found" });
  return findCategory;
};
