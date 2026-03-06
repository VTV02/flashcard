const mongoose = require("mongoose");

const deckSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: { type: String, required: true },
    isBuiltin: { type: Boolean, default: false },
    topics: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true },
);

deckSchema.index({ userId: 1, name: 1 }, { unique: true });

module.exports = mongoose.model("Deck", deckSchema);
