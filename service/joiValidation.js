const Joi = require("joi")

exports.signUp = Joi.object({
    name: Joi.string().trim().required(),
    email: Joi.string().email().trim().required(),
    password: Joi.string().trim().required(),
    confirmPassword: Joi.any().valid(Joi.ref("password")).required(),
    fcmToken: Joi.string().trim().optional(),
})

exports.login = Joi.object({
    email: Joi.string().email().trim().required(),
    password: Joi.string().trim().required(),
    fcmToken: Joi.string().trim().optional(),
})

exports.verifyOtp = Joi.object({
    email: Joi.string().email().trim().required(),
    otp: Joi.string().trim().required(),
})

exports.forgotPassword = Joi.object({
    email: Joi.string().email().trim().required(),
    password: Joi.string().trim().required(),
    confirmPassword: Joi.any().valid(Joi.ref("password")).required(),
})

exports.userProfile = Joi.object({
    profileImage: Joi.any(),
    name: Joi.string().trim().required(),
    profession: Joi.string().trim().required(),
    bio: Joi.string().trim().required(),
    address: Joi.string().trim().required(),
    skills: Joi.string().trim().required(),
    timeSlots: Joi.string().trim().required(),
    latitude: Joi.string().trim(),
    longitude: Joi.string().trim(),
})

exports.taskCreate = Joi.object({
    title: Joi.string().trim().required(),
    description: Joi.string().trim().required(),
    type: Joi.string().trim().required(),
    credit_hours: Joi.string().trim().required(),
    schedule_time: Joi.array().min(1).required(),
    location: Joi.string().trim().required(),
    skills: Joi.array().min(1).items(Joi.string().trim()).required(),
})

exports.socialVerify = Joi.object({
    token: Joi.string().trim().required(),
    fcmToken: Joi.string().trim().optional(),
})


