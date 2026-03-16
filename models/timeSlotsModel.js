const mongoose = require("mongoose");

const userTimeSlotSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "user",
    },
    slot_date: {
      type: Date,
    },
    slots_time: [
      {
        start_time: { type: Number },
        end_time: { type: Number },
        expire: {
          type: Boolean,
          default: false,
        },
      },
    ],
  },
  { timestamps: true }
);

const userTimeSlotModel = mongoose.model("timeslot", userTimeSlotSchema);
module.exports = userTimeSlotModel;

