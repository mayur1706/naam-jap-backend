import mongoose from "mongoose";

const goalSchema = new mongoose.Schema(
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
      default: null,
    },
    dailyTarget: {
      type: Number,
      required: true,
      min: 1,
      default: 108,
    },
    monthlyTarget: {
      type: Number,
      required: true,
      min: 1,
      default: 3240,
    },
    yearlyTarget: {
      type: Number,
      required: true,
      min: 1,
      default: 39420,
    },
  },
  {
    timestamps: true,
  }
);

goalSchema.index({ userId: 1, mantraId: 1 }, { unique: true });

const Goal = mongoose.model("Goal", goalSchema);

export default Goal;
