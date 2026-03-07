require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const authRoutes = require("./routes/auth");
const deckRoutes = require("./routes/decks");
const progressRoutes = require("./routes/progress");
const proxyRoutes = require("./routes/proxy");

const app = express();
const PORT = process.env.PORT || 5556;

// Middleware
app.use(cors());
app.use(express.json({ limit: "10mb" }));

// Set permissive CSP to allow inline scripts (needed for onclick handlers)
app.use((req, res, next) => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com https://unpkg.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https: data:; connect-src 'self' https:; media-src 'self' blob: https:;"
  );
  next();
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/decks", deckRoutes);
app.use("/api/progress", progressRoutes);
app.use("/api", proxyRoutes);

// Serve frontend in production
const clientDist = path.join(__dirname, "..", "client", "dist");
app.use(express.static(clientDist, {
  maxAge: '1h',
  setHeaders(res, filePath) {
    // Don't cache index.html so new deploys take effect immediately
    if (filePath.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache');
    }
  }
}));
app.get("*", (req, res) => {
  if (!req.path.startsWith("/api")) {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDist, "index.html"));
  }
});

// Connect to MongoDB and start
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log("✅ MongoDB connected");
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`🚀 Server running on http://localhost:${PORT}`);
      console.log(`   POST /api/auth/register  → Register`);
      console.log(`   POST /api/auth/login     → Login`);
      console.log(`   GET  /api/decks          → User Decks`);
      console.log(`   GET  /api/progress       → User Progress`);
      console.log(`   GET  /api/tts?text=      → Edge TTS`);
      console.log(`   GET  /api/image?q=       → Image Search`);
      console.log(`   POST /api/messages       → Anthropic AI`);
    });
  })
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err.message);
    console.log(
      "💡 Make sure MongoDB is running. Install: https://www.mongodb.com/try/download/community",
    );
    process.exit(1);
  });
