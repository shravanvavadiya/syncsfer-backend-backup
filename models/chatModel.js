const mongoose = require("mongoose");

const chatSchema = new mongoose.Schema({
    roomId: { type: String },
    toUser: { type: mongoose.Schema.Types.ObjectId, ref: "user" },
    fromUser: { type: mongoose.Schema.Types.ObjectId, ref: "user" },
    message: { type: String },
    isReplyMsg: { type: Boolean },
    isToRead: { type: Boolean, default: false },
    isFromRead: { type: Boolean, default: false },
    type: { type: String, enum: ["text", "audio", "image", "file", "task"], default: "text" },
    fileUrl: { type: String },
    fileName: { type: String },
    duration: { type: String },
    size: { type: String },
    deleteFor: [{ type: mongoose.Schema.Types.ObjectId, ref: "user" }],
    reqId: { type: mongoose.Schema.Types.ObjectId, ref: "taskRequests" },
}, { timestamps: true, versionKey: false });

const chatModel = mongoose.model("chat", chatSchema);
module.exports = chatModel;