const express = require("express");
const Progress = require("../models/Progress");
const auth = require("../middleware/auth");

const router = express.Router();

// Get user progress
router.get("/", auth, async (req, res) => {
  try {
    let progress = await Progress.findOne({ userId: req.userId });
    if (!progress) {
      progress = await Progress.create({ userId: req.userId });
    }
    res.json({ progress });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update progress (batch sync)
router.put("/", auth, async (req, res) => {
  try {
    const { known, wrong, bookmarks, activeDeck, srsData } = req.body;
    const update = {};
    if (known !== undefined) update.known = known;
    if (wrong !== undefined) update.wrong = wrong;
    if (bookmarks !== undefined) update.bookmarks = bookmarks;
    if (activeDeck !== undefined) update.activeDeck = activeDeck;
    if (srsData !== undefined) update.srsData = srsData;

    const progress = await Progress.findOneAndUpdate(
      { userId: req.userId },
      update,
      { new: true, upsert: true },
    );
    res.json({ progress });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add XP / update streak
router.post("/xp", auth, async (req, res) => {
  try {
    const { points } = req.body;
    let progress = await Progress.findOne({ userId: req.userId });
    if (!progress) {
      progress = await Progress.create({ userId: req.userId });
    }

    const today = new Date().toISOString().slice(0, 10);
    const streak = progress.streak || { streak: 0, xp: 0, lastDate: "" };

    if (streak.lastDate === today) {
      streak.xp += points || 0;
    } else {
      const yesterday = new Date(Date.now() - 86400000)
        .toISOString()
        .slice(0, 10);
      streak.streak = streak.lastDate === yesterday ? streak.streak + 1 : 1;
      streak.xp += points || 0;
      streak.lastDate = today;
    }

    progress.streak = streak;
    progress.markModified("streak");
    await progress.save();
    res.json({ streak });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
