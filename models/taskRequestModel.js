const mongoose = require("mongoose");

const taskRequestSchema = new mongoose.Schema({
    task: { type: mongoose.Schema.Types.ObjectId, ref: "task" },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "user" },
    toUser: { type: mongoose.Schema.Types.ObjectId, ref: "user" },
    status: { type: String, enum: ["accept", "pending", "reject", "cancelRequest", "completeRequest", "cancel", "complete"], default: "pending" },
    descriptionByUser: { type: String, default: "" },
    descriptionByToUser: { type: String, default: "" },
    images: [{ fileName: { type: String }, fileUrl: { type: String }, size: { type: String } }],
}, { timestamps: true, versionKey: false });

const taskRequestModel = mongoose.model("taskRequests", taskRequestSchema);
module.exports = taskRequestModel;