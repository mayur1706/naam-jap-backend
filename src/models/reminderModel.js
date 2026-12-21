import mongoose from "mongoose";

const reminderItemSchema = new mongoose.Schema(
  {
    enabled: {
      type: Boolean,
      default: false,
    },
    time: {
      type: String,
      trim: true,
      required: true,
    },
  },
  { _id: false }
);

const reminderSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    daily: {
      type: reminderItemSchema,
      default: () => ({ enabled: true, time: "6:00 AM" }),
    },
    evening: {
      type: reminderItemSchema,
      default: () => ({ enabled: true, time: "8:00 PM" }),
    },
    custom: {
      enabled: {
        type: Boolean,
        default: false,
      },
      time: {
        type: String,
        trim: true,
        default: "12:00 PM",
      },
      frequency: {
        type: String,
        enum: ["daily", "weekdays", "weekends", "custom"],
        default: "daily",
      },
    },
    targetIncompleteReminder: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const Reminder = mongoose.model("Reminder", reminderSchema);

export default Reminder;
