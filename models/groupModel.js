const mongoose = require("mongoose");

const groupSchema = new mongoose.Schema({
    taskId: { type: mongoose.Schema.Types.ObjectId, ref: "tasks" },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: "users" }],
}, { timestamps: true, versionKey: false });

const groupModel = mongoose.model("groups", groupSchema);
module.exports = groupModel;