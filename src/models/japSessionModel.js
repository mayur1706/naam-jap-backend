import mongoose from "mongoose";

const japSessionSchema = new mongoose.Schema(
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
    mantraTitle: {
      type: String,
      required: true,
      trim: true,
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
    durationSeconds: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    count: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      enum: ["active", "paused", "completed"],
      default: "completed",
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

japSessionSchema.index({ userId: 1, date: -1 });

const JapSession = mongoose.model("JapSession", japSessionSchema);

export default JapSession;
