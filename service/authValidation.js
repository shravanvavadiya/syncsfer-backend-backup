const jwt = require("jsonwebtoken");
const userModel = require("../models/userModel");

const authValidate = async (req, res, next) => {
  try {
    // #swagger.autoHeaders = false
    const authHeader = req.headers.authorization;
    if (!authHeader) {
      return res.status(401).json({
        message: "UnAuthorization, Add Auhtentication Token",
      });
    }
    const getToken = authHeader.split(" ")[1];
    const verifyToken = await jwt.verify(getToken, process.env.JWT_SEC);
    req.user = verifyToken;

    const findUser = await userModel.findOne({ _id: verifyToken?._id });
    if (!findUser) {
      return res.status(404).json({
        message: "User Not Found",
      });
    }

    // if (findUser?.isLogin == false) {
    //   return res.status(400).json({
    //     message: "User Is Not Login",
    //   });
    // }

    next();
  } catch (error) {
    console.log("authValidate--error===>", error);
    res.status(401).json({ error: error.message });
  }
};
module.exports = authValidate;
