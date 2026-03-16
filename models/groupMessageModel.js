const mongoose = require("mongoose");

const groupMessageSchema = new mongoose.Schema({
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "tasks" },
    fromUser: { type: mongoose.Schema.Types.ObjectId, ref: "user" },
    receiverId: { type: mongoose.Schema.Types.ObjectId, ref: "user" },
    message: { type: String, default: false },
    deleteFor: [{ type: mongoose.Schema.Types.ObjectId, ref: "user" }],
    fileUrl: { type: String, default: "" },
    fileName: { type: String, default: "" },
    size: { type: String, default: "" },
    type: { type: String, default: "" },
    duration: { type: String, default: "" },
}, { timestamps: true, versionKey: false });

const groupMessageModel = mongoose.model("groupMessages", groupMessageSchema);
module.exports = groupMessageModel; 