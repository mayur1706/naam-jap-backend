import mongoose from "mongoose";

const dailyNoteSchema = new mongoose.Schema(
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
    noteText: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

dailyNoteSchema.index({ userId: 1, mantraId: 1, date: 1 }, { unique: true });

const DailyNote = mongoose.model("DailyNote", dailyNoteSchema);

export default DailyNote;
