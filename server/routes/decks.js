const express = require("express");
const Deck = require("../models/Deck");
const auth = require("../middleware/auth");

const router = express.Router();

// Get all decks for current user
router.get("/", auth, async (req, res) => {
  try {
    const decks = await Deck.find({ userId: req.userId });
    // Build allDecks object like frontend expects: { deckName: { topic: [words] } }
    const result = {};
    for (const deck of decks) {
      result[deck.name] = deck.topics || {};
    }
    res.json({ decks: result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new deck
router.post("/", auth, async (req, res) => {
  try {
    const { name, topics } = req.body;
    if (!name || !topics) {
      return res.status(400).json({ error: "Name and topics required" });
    }
    // Upsert: update if exists, create if not
    const deck = await Deck.findOneAndUpdate(
      { userId: req.userId, name },
      { topics, isBuiltin: false },
      { new: true, upsert: true },
    );
    res.status(201).json({ deck });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a deck
router.delete("/:name", auth, async (req, res) => {
  try {
    const { name } = req.params;
    if (name === "builtin") {
      return res.status(400).json({ error: "Cannot delete builtin deck" });
    }
    await Deck.findOneAndDelete({ userId: req.userId, name });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
