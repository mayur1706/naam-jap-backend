import mongoose from "mongoose";

const dailyJapRecordSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    mantraId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Mantra",
      required: true,
      index: true,
    },
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    displayDate: {
      type: String,
      trim: true,
      default: "",
    },
    count: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    source: {
      type: String,
      enum: ["counter", "manual", "session"],
      default: "counter",
    },
    lastUpdated: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate records for the same user, mantra, and date
dailyJapRecordSchema.index({ userId: 1, mantraId: 1, date: 1 }, { unique: true });

const DailyJapRecord = mongoose.model("DailyJapRecord", dailyJapRecordSchema);

export default DailyJapRecord;
