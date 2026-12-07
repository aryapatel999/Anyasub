const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");

const supportedDomains = [
  "facebook.com", "fb.watch",
  "youtube.com", "youtu.be",
  "tiktok.com",
  "instagram.com", "instagr.am",
  "likee.com", "likee.video",
  "capcut.com",
  "spotify.com",
  "terabox.com",
  "twitter.com", "x.com",
  "drive.google.com",
  "soundcloud.com",
  "ndown.app",
  "pinterest.com", "pin.it"
];

// A downloader must never fill the Render container: the whole file is
// buffered in memory before it is written, so cap both the API answer and the
// media itself.
const API_MAX_BYTES = 5 * 1024 * 1024;
const MEDIA_MAX_BYTES = 200 * 1024 * 1024;

module.exports = {
  config: {
    name: "autodl",
    version: "4.0.0",
    author: "0xMr_King x ┃ Tanin Islam",
    role: 0,
    shortDescription: "All-in-one video/media downloader",
    longDescription:
      "Automatically downloads videos or media from Facebook, YouTube, TikTok, Instagram, Likee, CapCut, Spotify, Terabox, Twitter, Google Drive, SoundCloud, NDown, Pinterest, and more.",
    category: "utility",
    guide: { en: "Just send any supported media link (https://) to auto-download." }
  },

  onStart: async function({ api, event }) {
    api.sendMessage(
      { body: "📥 Send a video/media link (https://) from any supported site (YouTube, Facebook, TikTok, Instagram, Likee, CapCut, Spotify, Terabox, Twitter, Google Drive, SoundCloud, NDown, Pinterest, etc.) to auto-download." },
      event.threadID,
      event.messageID
    );
  },

  onChat: async function({ api, event }) {
    const content = event.body ? event.body.trim() : "";
    if (content.toLowerCase().startsWith("auto")) return;
    if (!content.startsWith("https://")) return;
    if (!supportedDomains.some(domain => content.includes(domain))) return;

    api.setMessageReaction("⌛️", event.messageID, () => {}, true);

    let filePath = null;
    try {
      const API = `https://xsaim8x-xxx-api.onrender.com/api/auto?url=${encodeURIComponent(content)}`;
      const res = await axios.get(API, { timeout: 45000, maxContentLength: API_MAX_BYTES });

      if (!res.data) throw new Error("No response from API");

      const mediaURL = res.data.high_quality || res.data.low_quality;
      if (!mediaURL) throw new Error("Media not found");

      const extension = /\.mp3(\?|$)/i.test(mediaURL) ? "mp3" : "mp4";
      const buffer = (await axios.get(mediaURL, {
        responseType: "arraybuffer",
        timeout: 120000,
        maxContentLength: MEDIA_MAX_BYTES,
        maxBodyLength: MEDIA_MAX_BYTES
      })).data;

      // Unique name: two users downloading at the same time must not share
      // (and delete) the same temp file.
      filePath = path.join(__dirname, "cache", `auto_media_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${extension}`);
      await fs.ensureDir(path.dirname(filePath));
      await fs.writeFile(filePath, Buffer.from(buffer));

      api.setMessageReaction("✅️", event.messageID, () => {}, true);

      const domain = supportedDomains.find(d => content.includes(d)) || "Unknown Platform";
      const platformName = domain.replace(/(\.com|\.app|\.video|\.net)/, "").toUpperCase();

      const infoCard =
        `╭─────────────────────────────────⬣\n` +
        `│ ${platformName}\n` +
        `│ Made by 0xMr_King x ┃ Tanin Islam\n` +
        `╰─────────────────────────────────⬣`;

      const stream = fs.createReadStream(filePath);
      const cleanup = () => {
        try { if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath); } catch (_e) { /* already gone */ }
      };
      stream.on("error", cleanup);
      api.sendMessage(
        { body: infoCard, attachment: stream },
        event.threadID,
        () => cleanup(),
        event.messageID
      );
    } catch (err) {
      try { if (filePath) fs.unlinkSync(filePath); } catch (_e) { /* ignore */ }
      console.error("[AUTODL] " + (err && err.message ? err.message : err));
      api.setMessageReaction("❌️", event.messageID, () => {}, true);
    }
  }
};
