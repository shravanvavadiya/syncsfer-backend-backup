const userModel = require("../models/userModel");
const otpModel = require("../models/otpModel");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { generateOtp, otpExpireTime } = require("../service/utilityService");
const Joi = require("../service/joiValidation");
const { sendEmailOTP, sendEmailWithTemplate } = require("../service/sendGrid");
const { findUserById } = require("./userControllers");

exports.signUp = async (req, res, next) => {
  try {
    // #swagger.tags = ['Auth']
    /*  #swagger.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        $ref: "#/components/schemas/signUp"
                    }  
                }
            }
        } 
    */

    const { name, email, password, confirmPassword, latitude, longitude, fcmToken } = req.body;

    const validateData = await Joi.signUp.validateAsync(req.body);

    const findUser = await userModel.findOne({ email: email, isOtpVerified: true });
    if (findUser) {
      return res.status(400).json({
        message: "This Email Is Already Exist",
      });
    }

    if (password != confirmPassword) {
      return res.status(400).json({
        message: "Password And Confirm Password Are Not Match",
      });
    }

    const bPass = await bcrypt.hash(password, 10);
    console.log("req.body ========>   ", req.body);

    const createUser = await userModel.findOneAndUpdate(
      { email: email, }, {
      name: name,
      email: email,
      loginFrom: "Email",
      password: bPass,
      role: "User",
      isLogin: true,
      latitude: 0,
      longitude: 0,
      location: { type: "Point", coordinates: [0, 0] },
      fcmToken: fcmToken || null

    }, { new: true, upsert: true });

    const token = await this.generateToken({ _id: createUser?._id });
    const refreshToken = await this.generateRefreshToken({
      _id: createUser?._id,
    });
    createUser.refreshToken = refreshToken;
    createUser.save();

    const getOtpData = await this.getOtp(createUser?._id, email);

    res.status(200).json({
      status: true,
      message: "User Register Successfully",
      data: createUser,
      token
    });
  } catch (error) {
    console.log("signUp--error===>", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.login = async (req, res, next) => {
  try {
    // #swagger.tags = ['Auth']
    /*  #swagger.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        $ref: "#/components/schemas/login"
                    }  
                }
            }
        } 
    */

    console.log("req.body====>", req.body);
    const { email, password, fcmToken } = req.body;

    const validateData = await Joi.login.validateAsync(req.body);

    const userData = await userModel
      .findOne({ email: email })
      .populate("skills userTimeSlots");
    console.log("userData====>", userData);
    if (!userData) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (!userData.password) {
      return res.status(400).json({
        status: false,
        message: "User Loging with Google or Apple",
      });
    }
    const isPasswordMatching = await bcrypt.compare(
      password,
      userData.password
    );
    if (!isPasswordMatching) {
      return res.status(400).json({
        status: false,
        message: "Password mismatch",
      });
    }

    const token = await this.generateToken({ _id: userData._id });
    const refreshToken = await this.generateRefreshToken({
      _id: userData._id,
    });
    userData.refreshToken = refreshToken;
    userData.isLogin = true;
    
    // Update FCM token if provided
    if (fcmToken) {
      userData.fcmToken = fcmToken;
    }
    
    userData.save();
    if (!userData?.isOtpVerified) {
      await this.getOtp(userData?._id, email);
    }
    console.log("userData====>", userData);

    res.status(200).json({
      status: true,
      message: "Successfully logged in",
      data: userData,
      token: token,
    });
  } catch (error) {
    console.log("login Error :- ", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.verifyOtp = async (req, res, next) => {
  try {
    // #swagger.tags = ['Auth']
    /*  #swagger.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        $ref: "#/components/schemas/verifyOtp"
                    }  
                }
            }
        } 
    */

    const { email, otp } = req.body;

    const validateData = await Joi.verifyOtp.validateAsync(req.body);
    const findUser = await this.userGetByEmail(email);

    const findOtp = await otpModel.findOne({ userId: findUser._id });
    if (!findOtp) {
      return res.status(404).json({
        status: false,
        message: "OTP Is Not Found",
      });
    }
    if (findOtp?.otp != parseInt(otp)) {
      return res.status(400).json({
        status: false,
        message: "Please enter the correct OTP. The OTP does not match.",
      });
    }

    if (Date.now() > findOtp?.expireTime) {
      return res.status(400).json({
        status: false,
        message: "OTP Has Been Expire",
      });
    }

    res.status(200).json({
      status: true,
      message: "OTP Verify SuccessFully",
      data: findUser,
    });
    findUser.isOtpVerified = true;
    await findUser.save()
    console.log("findUser===>", findUser);
    await otpModel.findByIdAndDelete(findOtp?._id);
  } catch (error) {
    console.log("verifyOtp--Error :- ", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    // #swagger.tags = ['Auth']
    /*  #swagger.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        $ref: "#/components/schemas/forgotPassword"
                    }  
                }
            }
        } 
    */

    const { email, password, confirmPassword } = req.body;

    const validateData = await Joi.forgotPassword.validateAsync(req.body);
    const findUser = await this.userGetByEmail(email);

    if (password != confirmPassword) {
      return res.status(400).json({
        status: false,
        message: "Password And Confirm Password Are Not Match",
      });
    }

    const oldPassCheck = await bcrypt.compare(password, findUser.password)
    if (oldPassCheck == true) {
      return res.status(400).json({
        status: false,
        message: "New password cannot be the same as the old password. Please enter a different password.",
      });
    }

    const newPassword = await bcrypt.hash(password, 10);
    findUser.password = newPassword;
    findUser.save();

    res.status(200).json({
      status: true,
      message: "Password Forgot Successfully",
    });
  } catch (error) {
    console.log("forgotPassword--Error :- ", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.reSendOtp = async (req, res, next) => {
  try {
    // #swagger.tags = ['Auth']
    /*  #swagger.parameters['email'] = {
            in: 'query',
            type: 'string',
            required: true
    } */

    const email = req.query.email;

    const findUser = await this.userGetByEmail(email);
    const otpGenerate = await this.getOtp(findUser?._id, email);

    res.status(200).json({
      status: true,
      message: "OTP Get SuccessFully",
      email: findUser?.email,
      OTP: otpGenerate?.otp,
    });
  } catch (error) {
    console.log("Error reSendOtp :- ", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.verifyGoogleAccessToken = async (req, res, next) => {
  try {
    // #swagger.tags = ['Auth']
    /*  #swagger.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        $ref: "#/components/schemas/socialVerify"
                    }  
                }
            }
        } 
    */

    const { token, fcmToken } = req.body;

    const decodedToken = jwt.decode(token, { complete: true });
    console.log("decodedToken====>", decodedToken);
    // return
    let email, userName, profileImage;
    if (typeof decodedToken.payload === "object") {
      email = decodedToken.payload.email;
      userName = decodedToken.payload.name;
      profileImage = decodedToken.payload.picture;
    } else {
      throw new Error("Invalid token");
    }

    const userData = await userModel.findOne({ email: email });
    console.log("userData====>", userData);

    if (userData) {
      const user = await userModel.findById(userData._id).populate("skills userTimeSlots");;
      const token = await this.generateToken({ _id: user._id });
      const refreshToken = await this.generateRefreshToken({ _id: user._id });
      user.refreshToken = refreshToken;
      user.isLogin = true;
      
      // Update FCM token if provided
      if (fcmToken) {
        user.fcmToken = fcmToken;
      }
      
      await user.save();
      
      return res.status(200).json({
        status: true,
        message: "Successfully logged in",
        data: user,
        token: token,
      });
    } else {
      const newUser = await userModel.create({
        email,
        name: userName,
        loginFrom: "Google",
        profileImage,
        isLogin: true,
        role: "User",
        latitude: 0,
        longitude: 0,
        location: { type: "Point", coordinates: [0, 0] },
        isOtpVerified: true,
        fcmToken: fcmToken || null
      });
      
      const token = await this.generateToken({ _id: newUser._id });
      const refreshToken = await this.generateRefreshToken({ _id: newUser._id });
      newUser.refreshToken = refreshToken;
      newUser.isLogin = true;
      await newUser.save();

      return res.status(200).json({
        status: true,
        message: "Successfully logged in",
        data: newUser,
        token: token,
      });
    }
  } catch (error) {
    console.log("Error verifyGoogleAccessToken :- ", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.verifyAppleAccessToken = async (req, res, next) => {
  try {
    // #swagger.tags = ['Auth']
    /*  #swagger.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        $ref: "#/components/schemas/socialVerify"
                    }  
                }
            }
        } 
    */

    const { token, fcmToken } = req.body;

    const decodedToken = jwt.decode(token, { complete: true });
    if (typeof decodedToken.payload !== "object") {
      throw new HttpException("Invalid", HttpStatus.BAD_REQUEST);
    }
    const email = decodedToken.payload.email;
    const profileImage = decodedToken.payload.picture;
    const userData = await userModel.findOne({ email: email });
    if (userData) {
      const user = await userModel.findById(userData._id).populate("skills userTimeSlots");;
      if (!user.isLogin) {
        user.isLogin = true;
      }
      // Update FCM token if provided
      if (fcmToken) {
        user.fcmToken = fcmToken;
      }
      await user.save();

      return res.status(200).json(await this.createResponse(user));
    } else {
      const newUser = await userModel.create({
        email,
        loginFrom: "Apple",
        profileImage,
        isLogin: true,
        role: "User",
        latitude: 0,
        longitude: 0,
        location: { type: "Point", coordinates: [0, 0] },
        isOtpVerified: true,
        fcmToken: fcmToken || null
      });
      return res.status(200).json(await this.createResponse(newUser));
    }
  } catch (error) {
    console.log("Error verifyAppleAccessToken :- ", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.logOut = async (req, res, next) => {
  try {
    // #swagger.tags = ['Auth']

    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);

    const userData = await userModel.findByIdAndUpdate(
      userDetails?._id,
      { $set: { isLogin: false } },
      { new: true }
    );

    res.status(200).json({
      status: true,
      message: "User LogOut Successfully",
      data: userData,
    });
  } catch (error) {
    console.log("Error logOut :- ", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.deleteAccount = async (req, res, next) => {
  try {
    // #swagger.tags = ['Auth']

    const userId = req.user._id;
    const userDetails = await findUserById(userId, res);

    const userData = await userModel.findByIdAndDelete(userDetails?._id);

    res.status(200).json({
      status: true,
      message: "Account Delete Successfully",
      data: userData,
    });
  } catch (error) {
    console.log("Error logOut :- ", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

exports.updateFcmToken = async (req, res, next) => {
  try {
    // #swagger.tags = ['Auth']
    /*  #swagger.requestBody = {
            required: true,
            content: {
                "application/json": {
                    schema: {
                        $ref: "#/components/schemas/updateFcmToken"
                    }  
                }
            }
        } 
    */

    const { fcmToken } = req.body;
    const userId = req.user._id;

    if (!fcmToken) {
      return res.status(400).json({
        status: false,
        message: "FCM token is required",
      });
    }

    const userData = await userModel.findByIdAndUpdate(
      userId,
      { fcmToken: fcmToken },
      { new: true }
    );

    res.status(200).json({
      status: true,
      message: "FCM token updated successfully",
      data: userData,
    });
  } catch (error) {
    console.log("Error updateFcmToken :- ", error);
    res.status(500).json({ status: false, error: error.message });
  }
};

/* --------- only functions ---------  */
exports.getOtp = async (userId, email) => {
  const otp = await generateOtp(4);
  const otpExpire = await otpExpireTime();
  const findUser = await otpModel.findOneAndUpdate(
    { userId: userId },
    {
      userId: userId,
      otp: otp,
      expireTime: otpExpire,
    },
    { new: true, upsert: true }
  );
   await sendEmailOTP(email, otp)

  // sendEmailWithTemplate(email, "Syncsfer App OTP", otp)
  return findUser;
};

exports.generateToken = async (payload) => {
  const access_token = await jwt.sign(payload, process.env.JWT_SEC, {
    expiresIn: "7d",
  });
  return access_token;
};

exports.generateRefreshToken = async (payload) => {
  const refresh_token = await jwt.sign(payload, process.env.JWT_SEC, {
    expiresIn: "30d",
  });
  return refresh_token;
};

exports.userGetByEmail = async (email) => {
  const user = await userModel.findOne({ email });
  if (!user) {
    throw new Error("User Not Found");
  }
  return user;
};

exports.createResponse = async (user) => {
  const token = await this.generateToken({ _id: user?._id });
  const refreshToken = await this.generateRefreshToken({
    _id: user?._id,
  });
  user.refreshToken = refreshToken;
  user.save();

  return {
    status: true,
    data: user,
    token: token,
    message: "Successfully logged in",
  };
};
