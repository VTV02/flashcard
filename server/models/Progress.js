const mongoose = require("mongoose");

const progressSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    known: { type: [String], default: [] },
    wrong: { type: [String], default: [] },
    bookmarks: { type: [String], default: [] },
    activeDeck: { type: String, default: "builtin" },
    srsData: { type: mongoose.Schema.Types.Mixed, default: {} },
    streak: {
      streak: { type: Number, default: 0 },
      xp: { type: Number, default: 0 },
      lastDate: { type: String, default: "" },
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Progress", progressSchema);
