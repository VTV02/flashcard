const express = require("express");
const https = require("https");
const { MsEdgeTTS, OUTPUT_FORMAT } = require("msedge-tts");

const router = express.Router();

function httpsGet(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "FlashcardApp/1.0" } }, (res) => {
        if (
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location
        ) {
          httpsGet(res.headers.location).then(resolve).catch(reject);
          return;
        }
        let data = "";
        res.on("data", (chunk) => {
          data += chunk;
        });
        res.on("end", () => resolve({ status: res.statusCode, data }));
      })
      .on("error", reject);
  });
}

const imgCache = {};
const ttsCache = {};

// ===== TTS =====
let ttsInstance = null;

async function getTTS(voice) {
  const tts = new MsEdgeTTS();
  await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  return tts;
}

router.get("/tts", async (req, res) => {
  const text = req.query.text || "";
  const voice = req.query.voice || "en-US-AriaNeural";
  const rate = req.query.rate || "-5%";

  if (!text) {
    return res.status(400).json({ error: "Missing text" });
  }

  const cacheKey = text.substring(0, 200) + "_" + voice;
  if (ttsCache[cacheKey]) {
    res.writeHead(200, {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "public, max-age=86400",
    });
    return res.end(ttsCache[cacheKey]);
  }

  try {
    const tts = await getTTS(voice);
    const { audioStream } = tts.toStream(text, { rate });

    // Timeout after 10 seconds
    const timeout = setTimeout(() => {
      if (!res.headersSent) {
        audioStream.destroy();
        res.status(504).json({ error: "TTS timeout" });
      }
    }, 10000);

    const chunks = [];
    audioStream.on("data", (chunk) => {
      if (Buffer.isBuffer(chunk)) chunks.push(chunk);
    });
    audioStream.on("end", () => {
      clearTimeout(timeout);
      if (res.headersSent) return;
      const audioBuffer = Buffer.concat(chunks);
      if (audioBuffer.length > 0) {
        ttsCache[cacheKey] = audioBuffer;
      }
      res.writeHead(200, {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=86400",
      });
      res.end(audioBuffer);
    });
    audioStream.on("error", (e) => {
      clearTimeout(timeout);
      console.error("TTS stream error:", e.message);
      if (!res.headersSent) res.status(500).json({ error: e.message });
    });
  } catch (e) {
    console.error("TTS error:", e.message);
    if (!res.headersSent) res.status(500).json({ error: e.message });
  }
});

// ===== Image Search =====
router.get("/image", async (req, res) => {
  const query = req.query.q || "";
  if (!query) {
    return res.status(400).json({ error: "Missing query parameter" });
  }

  if (imgCache[query.toLowerCase()]) {
    return res.json(imgCache[query.toLowerCase()]);
  }

  const wikiUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(query)}`;
  try {
    const result = await httpsGet(wikiUrl);
    let imgUrl = null,
      desc = "";
    try {
      const data = JSON.parse(result.data);
      if (data.thumbnail && data.thumbnail.source)
        imgUrl = data.thumbnail.source;
      desc = data.extract || "";
    } catch (e) {}

    if (!imgUrl) {
      const commonsUrl = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srnamespace=6&srlimit=1&format=json`;
      try {
        const cResult = await httpsGet(commonsUrl);
        const cData = JSON.parse(cResult.data);
        if (cData.query?.search?.length > 0) {
          const title = cData.query.search[0].title;
          const fileUrl = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(title)}&prop=imageinfo&iiprop=url|thumburl&iiurlwidth=300&format=json`;
          const fResult = await httpsGet(fileUrl);
          const fData = JSON.parse(fResult.data);
          const page = Object.values(fData.query.pages)[0];
          if (page.imageinfo?.[0]) {
            imgUrl = page.imageinfo[0].thumburl || page.imageinfo[0].url;
          }
        }
      } catch (e) {}
    }

    const response = { url: imgUrl, desc: (desc || "").substring(0, 100) };
    imgCache[query.toLowerCase()] = response;
    res.json(response);
  } catch (e) {
    res.json({ url: null, desc: "", error: e.message });
  }
});

// ===== Anthropic API Proxy =====
router.post("/messages", (req, res) => {
  const body = JSON.stringify(req.body);
  const options = {
    hostname: "api.anthropic.com",
    path: "/v1/messages",
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    timeout: 30000,
  };

  const proxy = https.request(options, (apiRes) => {
    res.writeHead(apiRes.statusCode, { "Content-Type": "application/json" });
    apiRes.pipe(res);
  });

  proxy.on("timeout", () => {
    proxy.destroy();
    if (!res.headersSent) res.status(504).json({ error: "API timeout" });
  });

  proxy.on("error", (e) => {
    if (!res.headersSent) res.status(500).json({ error: e.message });
  });

  proxy.write(body);
  proxy.end();
});

module.exports = router;
