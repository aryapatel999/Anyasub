"use strict";

const axios = require("axios");
const fs = require("fs-extra");
const path = require("path");
const moment = require("moment-timezone");

const DAILY_REWARD = { coin: 5000, exp: 300 };
const DAY_KEY_FORMAT = "DD/MM/YYYY";

const BOLD_MAP = (() => {
	const map = {};
	const plain = Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789");
	const glyphs = Array.from("𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗");
	for (let i = 0; i < plain.length; i++) map[plain[i]] = glyphs[i];
	return map;
})();

function bold(text) {
	return Array.from(String(text == null ? "" : text)).map(c => BOLD_MAP[c] || c).join("");
}

// ---- Premium card typography (same font stack as rank.js) ----
let FONTS_READY = false;
function ensureFonts(Canvas) {
	if (FONTS_READY) return;
	FONTS_READY = true;
	const fontDir = path.join(__dirname, "assets", "font");
	const list = [
		["HindSiliguri-Regular.ttf", "HindSiliguri"],
		["BeVietnamPro-Bold.ttf", "BeVietnamPro-Bold"],
		["BeVietnamPro-SemiBold.ttf", "BeVietnamPro-SemiBold"],
		["BeVietnamPro-Regular.ttf", "BeVietnamPro-Regular"]
	];
	for (const [file, family] of list) {
		try {
			const filePath = path.join(fontDir, file);
			if (typeof Canvas.registerFont === "function")
				Canvas.registerFont(filePath, { family });
			else if (Canvas.GlobalFonts && typeof Canvas.GlobalFonts.registerFromPath === "function")
				Canvas.GlobalFonts.registerFromPath(filePath, family);
		}
		catch (e) { /* fall back to Arial */ }
	}
}

function font(size, weight = "700", family = "BeVietnamPro-Bold") {
	return `${weight} ${size}px "${family}", "HindSiliguri", "BeVietnamPro-Regular", Arial, sans-serif`;
}

function toGraphemes(text) {
	try {
		if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function")
			return Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), item => item.segment);
	}
	catch (e) { /* fall through */ }
	return Array.from(text);
}

// Truncate without splitting emoji, surrogate pairs, or Bengali clusters.
function fitText(ctx, value, maxWidth) {
	const text = String(value == null ? "" : value).trim();
	if (!text) return "";
	if (ctx.measureText(text).width <= maxWidth) return text;
	const chars = toGraphemes(text);
	const suffix = "…";
	let low = 0;
	let high = chars.length;
	let best = "";
	while (low <= high) {
		const mid = (low + high) >> 1;
		const candidate = chars.slice(0, mid).join("");
		if (ctx.measureText(candidate + suffix).width <= maxWidth) {
			best = candidate;
			low = mid + 1;
		}
		else {
			high = mid - 1;
		}
	}
	return (best.trim() || chars[0] || "") + suffix;
}

// Full clear total is computed from TASKS below. Rewards are split by effort:
// 200 messages is the biggest grind, then the slot / dice marathons, then games.
const TASKS = [
	{ key: "slot", title: "Play Slot", detail: "Play slot 40 times", target: 40, reward: 2500000, match: n => n === "slot" },
	{ key: "dice", title: "Play Dice", detail: "Play dice 30 times", target: 30, reward: 2000000, match: n => n === "dice" || n === "roll" },
	{ key: "msg1", title: "Give 1 Msg", detail: "Give 1 msg", target: 1, reward: 100000, message: true },
	{ key: "msg200", title: "Msg 200 Times", detail: "Msg 200 times", target: 200, reward: 4000000, message: true },
	{ key: "wifuvid", title: "Use Wifuvid", detail: "Use wifuvid 10 times", target: 10, reward: 1000000, match: n => n === "wifuvid" },
	{ key: "pair", title: "Use Pair Cmds", detail: "Use any pair command", target: 1, reward: 1000000, match: n => /^pair/.test(n) },
	{ key: "word", title: "Word Puzzle", detail: "Play word 20 times", target: 20, reward: 1000000, match: n => ["word", "wordle", "unscramble"].includes(n) },
	{ key: "math", title: "Math Duel", detail: "Play math 10 times", target: 10, reward: 800000, match: n => n === "math" },
	{ key: "wbquiz", title: "Weeb Quiz", detail: "Play wbquiz 10 times", target: 10, reward: 800000, match: n => n === "wbquiz" },
	{ key: "flagquiz", title: "Flag Quiz", detail: "Play flagquiz 10 times", target: 10, reward: 800000, match: n => n === "flagquiz" },
	{ key: "narutoquiz", title: "Naruto Quiz", detail: "Play narutoquiz 5 times", target: 5, reward: 600000, match: n => n === "narutoquiz" },
	{ key: "guessnumber", title: "Guess Number", detail: "Play guessnumber 10 times", target: 10, reward: 500000, match: n => n === "guessnumber" }
];

const FULL_CLEAR_REWARD = TASKS.reduce((sum, task) => sum + task.reward, 0);

const TASK_CAPTION = bold("Here is your daily task bby"); //[span_9](start_span)[span_9](end_span)

function dayKey() {
	return moment.tz("Asia/Dhaka").format(DAY_KEY_FORMAT); //[span_10](start_span)[span_10](end_span)
}

function safePrefix(prefix) {
	return String(prefix || (global.GoatBot && global.GoatBot.config && global.GoatBot.config.prefix) || "("); //[span_11](start_span)[span_11](end_span)
}

function moneyText(n) {
	if (global.utils && typeof global.utils.formatCompact === "function")
		return global.utils.formatCompact(n); //[span_12](start_span)[span_12](end_span)
	const v = Number(n) || 0; //[span_13](start_span)[span_13](end_span)
	if (v >= 1e12) return (v / 1e12).toFixed(2) + "T"; // extra guard
	if (v >= 1e9) return (v / 1e9).toFixed(2) + "B"; // extra guard
	if (v >= 1e6) return (v / 1e6).toFixed(2) + "M"; // extra guard
	if (v >= 1e3) return (v / 1e3).toFixed(2) + "K"; // extra guard
	return String(Math.round(v)); //[span_14](start_span)[span_14](end_span)
}

function ensureState(user) {
	if (!user.data || typeof user.data !== "object") user.data = {}; //[span_15](start_span)[span_15](end_span)
	const key = dayKey(); //[span_16](start_span)[span_16](end_span)
	let s = user.data.daily; //[span_17](start_span)[span_17](end_span)
	if (!s || s.day !== key) s = { day: key, progress: {}, claimed: {} }; //[span_18](start_span)[span_18](end_span)
	if (!s.progress || typeof s.progress !== "object") s.progress = {}; //[span_19](start_span)[span_19](end_span)
	if (!s.claimed || typeof s.claimed !== "object") s.claimed = {}; //[span_20](start_span)[span_20](end_span)
	user.data.daily = s; //[span_21](start_span)[span_21](end_span)
	return s; //[span_22](start_span)[span_22](end_span)
}

const writeLocks = new Map();
function withLock(id, worker) {
	const prev = writeLocks.get(id) || Promise.resolve(); //[span_23](start_span)[span_23](end_span)
	const next = prev.catch(() => {}).then(worker); //[span_24](start_span)[span_24](end_span)
	writeLocks.set(id, next); //[span_25](start_span)[span_25](end_span)
	next.then(() => { if (writeLocks.get(id) === next) writeLocks.delete(id); }).catch(() => {}); //[span_26](start_span)[span_26](end_span)
	return next; //[span_27](start_span)[span_27](end_span)
}

let usersDataRef = null;
function store(provided) {
	if (provided && typeof provided.get === "function") return provided;
	if (global.dailyUsersData && typeof global.dailyUsersData.get === "function") return global.dailyUsersData; //[span_28](start_span)[span_28](end_span)
	if (global.db && global.db.usersData && typeof global.db.usersData.get === "function") return global.db.usersData; //[span_29](start_span)[span_29](end_span)
	return usersDataRef; //[span_30](start_span)[span_30](end_span)
}

function bump(userID, keys, providedUsersData) {
	const usersData = store(providedUsersData); //[span_31](start_span)[span_31](end_span)
	if (providedUsersData && typeof providedUsersData.get === "function") global.dailyUsersData = providedUsersData;
	if (!usersData || typeof usersData.get !== "function" || !keys.length) return; //[span_32](start_span)[span_32](end_span)
	withLock(String(userID), async () => { //[span_33](start_span)[span_33](end_span)
		const user = await usersData.get(userID); //[span_34](start_span)[span_34](end_span)
		if (!user) return; //[span_35](start_span)[span_35](end_span)
		const state = ensureState(user); //[span_36](start_span)[span_36](end_span)
		let changed = false; //[span_37](start_span)[span_37](end_span)
		for (const t of TASKS) { //[span_38](start_span)[span_38](end_span)
			if (!keys.includes(t.key)) continue; //[span_39](start_span)[span_39](end_span)
			const current = Number(state.progress[t.key] || 0); //[span_40](start_span)[span_40](end_span)
			if (current >= t.target) continue; //[span_41](start_span)[span_41](end_span)
			state.progress[t.key] = current + 1; //[span_42](start_span)[span_42](end_span)
			changed = true; //[span_43](start_span)[span_43](end_span)
		}
		if (changed) await usersData.set(userID, user.data.daily, "data.daily"); //[span_44](start_span)[span_44](end_span)
	}).catch(err => console.error("[DAILY_TRACKER] save failed:", err && err.message ? err.message : err)); //[span_45](start_span)[span_45](end_span)
}

if (!global.__aliyaDailyTaskTracker) {
	global.__aliyaDailyTaskTracker = true; //[span_46](start_span)[span_46](end_span)
	global.dailyTaskTracker = function (userID, commandName, usersData) { //[span_47](start_span)[span_47](end_span)
		try {
			const name = String(commandName || "").toLowerCase(); //[span_48](start_span)[span_48](end_span)
			if (!name) return; //[span_49](start_span)[span_49](end_span)
			const keys = TASKS.filter(t => typeof t.match === "function" && t.match(name)).map(t => t.key); //[span_50](start_span)[span_50](end_span)
			if (keys.length) bump(userID, keys, usersData); //[span_51](start_span)[span_51](end_span)
		} catch (e) { console.error("[DAILY_TRACKER] task match failed:", e && e.message ? e.message : e); } //[span_52](start_span)[span_52](end_span)
	};
	global.dailyMessageTracker = function (userID, usersData) { //[span_53](start_span)[span_53](end_span)
		try { bump(userID, TASKS.filter(t => t.message).map(t => t.key), usersData); } //[span_54](start_span)[span_54](end_span)
		catch (e) { console.error("[DAILY_TRACKER] message match failed:", e && e.message ? e.message : e); } //[span_55](start_span)[span_55](end_span)
	};
}

async function fetchBuffer(url, timeout) {
	const r = await axios.get(url, { responseType: "arraybuffer", timeout: timeout || 12000 }); //[span_56](start_span)[span_56](end_span)
	const buf = Buffer.from(r.data); //[span_57](start_span)[span_57](end_span)
	const contentType = String(r.headers?.["content-type"] || "").toLowerCase(); // extra guard
	const isImageType = contentType.startsWith("image/"); // extra guard
	const isJPEG = buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff; // extra guard
	const isPNG = buf.length > 8 && buf.subarray(1, 4).toString() === "PNG"; // extra guard
	if (!isImageType && !isJPEG && !isPNG) throw new Error("Not an image response: " + contentType); // extra guard
	return buf;
}

async function getAvatarBuffer(usersData, uid) {
	const urls = []; //[span_63](start_span)[span_63](end_span)
	try {
		if (usersData && typeof usersData.getAvatarUrl === "function") { //[span_64](start_span)[span_64](end_span)
			const u = await usersData.getAvatarUrl(uid); //[span_65](start_span)[span_65](end_span)
			if (u) urls.push(u); //[span_66](start_span)[span_66](end_span)
		}
	} catch (e) { } //[span_67](start_span)[span_67](end_span)
	urls.push(`https://graph.facebook.com/${uid}/picture?width=512&height=512&access_token=6628568379%7Cc1e620fa708a1d5696fb991c1bde5662`); //[span_68](start_span)[span_68](end_span)
	for (const u of urls) { //[span_69](start_span)[span_69](end_span)
		try { return await fetchBuffer(u, 10000); } //[span_70](start_span)[span_70](end_span)
		catch (e) { } //[span_71](start_span)[span_71](end_span)
	}
	return null; //[span_72](start_span)[span_72](end_span)
}

function drawGlow(ctx, x, y, radius, color) {
	const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
	g.addColorStop(0, color);
	g.addColorStop(1, "rgba(0,0,0,0)");
	ctx.fillStyle = g;
	ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function rr(ctx, x, y, w, h, r) {
	r = Math.min(r, w / 2, h / 2); //[span_73](start_span)[span_73](end_span)
	ctx.beginPath(); //[span_74](start_span)[span_74](end_span)
	ctx.moveTo(x + r, y); //[span_75](start_span)[span_75](end_span)
	ctx.arcTo(x + w, y, x + w, y + h, r); //[span_76](start_span)[span_76](end_span)
	ctx.arcTo(x + w, y + h, x, y + h, r); //[span_77](start_span)[span_77](end_span)
	ctx.arcTo(x, y + h, x, y, r); //[span_78](start_span)[span_78](end_span)
	ctx.arcTo(x, y, x + w, y, r); //[span_79](start_span)[span_79](end_span)
	ctx.closePath(); //[span_80](start_span)[span_80](end_span)
}

function pad2(n) {
	return String(n).padStart(2, "0");
}

function drawStatBox(ctx, x, y, width, height, label, value, accent) {
	const fill = ctx.createLinearGradient(x, y, x + width, y + height);
	fill.addColorStop(0, "rgba(255,255,255,0.060)");
	fill.addColorStop(1, "rgba(255,255,255,0.014)");
	rr(ctx, x, y, width, height, 14);
	ctx.fillStyle = fill;
	ctx.fill();
	rr(ctx, x, y, width, height, 14);
	ctx.strokeStyle = "rgba(148,190,255,0.15)";
	ctx.lineWidth = 1;
	ctx.stroke();

	ctx.textAlign = "left";
	ctx.font = font(11, "700", "BeVietnamPro-Bold");
	ctx.fillStyle = "rgba(190,215,245,0.70)";
	ctx.fillText(label, x + 14, y + 24);

	ctx.font = font(23, "700", "BeVietnamPro-Bold");
	ctx.fillStyle = accent;
	ctx.fillText(fitText(ctx, value, width - 28), x + 14, y + 58);
}

function drawPill(ctx, x, y, width, height, fill, text, color) {
	rr(ctx, x, y, width, height, height / 2);
	ctx.fillStyle = fill;
	ctx.fill();
	ctx.textAlign = "center";
	ctx.font = font(12, "700", "BeVietnamPro-Bold");
	ctx.fillStyle = color;
	ctx.fillText(text, x + width / 2, y + height / 2 + 4);
}

function shortName(name, max) {
	const s = String(name || "Facebook User"); //[span_81](start_span)[span_81](end_span)
	return s.length > max ? s.slice(0, max - 1) + "..." : s; //[span_82](start_span)[span_82](end_span)
}

const RED = "#ef4444";
const GREEN = "#22c55e";

function statusOf(task, state) {
	const done = Number(state.progress[task.key] || 0); //[span_83](start_span)[span_83](end_span)
	// Incomplete tasks are RED; complete tasks are GREEN.
	if (state.claimed[task.key]) return { label: "CLAIMED", color: GREEN, bg: "rgba(34, 197, 94, 0.22)", complete: true }; //[span_84](start_span)[span_84](end_span)
	if (done >= task.target) return { label: "READY", color: GREEN, bg: "rgba(34, 197, 94, 0.20)", complete: true }; //[span_85](start_span)[span_85](end_span)
	return { label: "IN PROGRESS", color: RED, bg: "rgba(239, 68, 68, 0.18)", complete: false }; //[span_86](start_span)[span_86](end_span)
}

async function imageCard(name, uid, tasks, state, prefix, avatarBuf) {
	let canvasLib;
	try { canvasLib = require("canvas"); }
	catch (e) { return null; }
	const { createCanvas, loadImage } = canvasLib;
	ensureFonts(canvasLib);

	const W = 1200;
	const M = 40;
	const innerW = W - M * 2;
	const heroY = 44;
	const heroH = 236;
	const statsY = heroY + heroH + 18;
	const statsH = 92;
	const headY = statsY + statsH + 34;
	const gridY = headY + 46;
	const gap = 18;
	const cardW = (innerW - gap * 2) / 3;
	const cardH = 146;
	const rowGap = 16;
	const rows = Math.max(1, Math.ceil(tasks.length / 3));
	const H = gridY + rows * cardH + (rows - 1) * rowGap + 92;
	const canvas = createCanvas(W, H);
	const ctx = canvas.getContext("2d");

	// ---------------- aurora background ----------------
	const bg = ctx.createLinearGradient(0, 0, W, H);
	bg.addColorStop(0, "#04060e");
	bg.addColorStop(0.42, "#081022");
	bg.addColorStop(0.72, "#0d0a25");
	bg.addColorStop(1, "#180a2b");
	ctx.fillStyle = bg;
	ctx.fillRect(0, 0, W, H);

	drawGlow(ctx, 190, 120, 520, "rgba(34,211,238,0.22)");
	drawGlow(ctx, W - 120, H * 0.35, 560, "rgba(139,92,246,0.26)");
	drawGlow(ctx, W * 0.5, H - 80, 520, "rgba(244,114,182,0.14)");
	drawGlow(ctx, 120, H - 70, 380, "rgba(52,211,153,0.10)");

	// faint tech grid for depth (kept very low so text stays readable)
	ctx.save();
	ctx.strokeStyle = "rgba(120,180,255,0.035)";
	ctx.lineWidth = 1;
	for (let gx = 0; gx <= W; gx += 64) {
		ctx.beginPath();
		ctx.moveTo(gx, 0);
		ctx.lineTo(gx, H);
		ctx.stroke();
	}
	for (let gy = 0; gy <= H; gy += 64) {
		ctx.beginPath();
		ctx.moveTo(0, gy);
		ctx.lineTo(W, gy);
		ctx.stroke();
	}
	ctx.restore();

	// soft diagonal light beams
	ctx.save();
	ctx.globalAlpha = 0.085;
	const beam = ctx.createLinearGradient(0, 0, W, H);
	beam.addColorStop(0, "#22d3ee");
	beam.addColorStop(0.55, "#8b5cf6");
	beam.addColorStop(1, "rgba(0,0,0,0)");
	ctx.fillStyle = beam;
	ctx.beginPath();
	ctx.moveTo(-140, H + 60);
	ctx.lineTo(300, -60);
	ctx.lineTo(470, -60);
	ctx.lineTo(40, H + 60);
	ctx.closePath();
	ctx.fill();
	ctx.beginPath();
	ctx.moveTo(W + 140, H + 60);
	ctx.lineTo(W - 300, -60);
	ctx.lineTo(W - 470, -60);
	ctx.lineTo(W - 40, H + 60);
	ctx.closePath();
	ctx.fill();
	ctx.restore();

	// tiny deterministic stars
	let seed = 20260212;
	const rand = () => {
		seed = (seed * 1103515245 + 12345) & 0x7fffffff;
		return seed / 0x7fffffff;
	};
	for (let i = 0; i < 72; i++) {
		const px = rand() * W;
		const py = rand() * H;
		const r = 0.6 + rand() * 1.7;
		ctx.beginPath();
		ctx.arc(px, py, r, 0, Math.PI * 2);
		ctx.fillStyle = `rgba(${175 + Math.floor(rand() * 60)}, ${215 + Math.floor(rand() * 40)}, 255, ${0.10 + rand() * 0.32})`;
		ctx.fill();
	}

	const vig = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.26, W / 2, H / 2, Math.max(W, H) * 0.80);
	vig.addColorStop(0, "rgba(0,0,0,0)");
	vig.addColorStop(1, "rgba(0,0,0,0.48)");
	ctx.fillStyle = vig;
	ctx.fillRect(0, 0, W, H);

	// ---------------- outer frame ----------------
	const fx = 22;
	const fy = 22;
	const fw = W - 44;
	const fh = H - 44;
	rr(ctx, fx, fy, fw, fh, 38);
	ctx.fillStyle = "rgba(4,8,18,0.58)";
	ctx.fill();
	const frameGrad = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
	frameGrad.addColorStop(0, "rgba(34,211,238,0.90)");
	frameGrad.addColorStop(0.5, "rgba(139,92,246,0.85)");
	frameGrad.addColorStop(1, "rgba(244,114,182,0.90)");
	rr(ctx, fx, fy, fw, fh, 38);
	ctx.strokeStyle = frameGrad;
	ctx.lineWidth = 2.4;
	ctx.stroke();

	// HUD corner brackets
	const cornerLen = 34;
	[
		[fx + 12, fy + 12, 1, 1, "#22d3ee"],
		[fx + fw - 12, fy + 12, -1, 1, "#f472b6"],
		[fx + 6, fy + fh - 4, 1, -1, "#34d399"],
		[fx + fw - 6, fy + fh - 4, -1, -1, "#a78bfa"]
	].forEach(([cx, cy, sx, sy, color]) => {
		ctx.save();
		ctx.strokeStyle = color;
		ctx.globalAlpha = 0.72;
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(cx + sx * cornerLen, cy);
		ctx.lineTo(cx, cy);
		ctx.lineTo(cx, cy + sy * cornerLen);
		ctx.stroke();
		ctx.restore();
	});

	// ---------------- hero ----------------
	const doneCount = tasks.filter(t => Number(state.progress[t.key] || 0) >= t.target || state.claimed[t.key]).length;
	const claimedCount = tasks.filter(t => state.claimed[t.key]).length;
	const readyCount = Math.max(0, doneCount - claimedCount);
	const pct = Math.round((doneCount / Math.max(1, tasks.length)) * 100);

	ctx.save();
	ctx.shadowColor = "rgba(34,211,238,0.30)";
	ctx.shadowBlur = 34;
	const heroFill = ctx.createLinearGradient(M, heroY, M + innerW, heroY + heroH);
	heroFill.addColorStop(0, "rgba(12,28,54,0.98)");
	heroFill.addColorStop(0.5, "rgba(19,18,48,0.98)");
	heroFill.addColorStop(1, "rgba(38,14,54,0.98)");
	rr(ctx, M, heroY, innerW, heroH, 30);
	ctx.fillStyle = heroFill;
	ctx.fill();
	ctx.restore();

	// hero decoration, clipped to the rounded panel
	ctx.save();
	rr(ctx, M, heroY, innerW, heroH, 30);
	ctx.clip();
	ctx.globalAlpha = 0.20;
	drawGlow(ctx, M + innerW - 150, heroY + 30, 240, "#22d3ee");
	drawGlow(ctx, M + innerW - 30, heroY + heroH - 10, 270, "#f472b6");
	ctx.globalAlpha = 1;
	ctx.strokeStyle = "rgba(255,255,255,0.07)";
	ctx.lineWidth = 1.5;
	for (let i = 0; i < 3; i++) {
		ctx.beginPath();
		ctx.arc(M + innerW - 118, heroY + heroH / 2, 84 + i * 26, 0, Math.PI * 2);
		ctx.stroke();
	}
	ctx.globalAlpha = 0.055;
	ctx.fillStyle = "#ffffff";
	ctx.beginPath();
	ctx.moveTo(M + innerW * 0.34, heroY);
	ctx.lineTo(M + innerW * 0.54, heroY);
	ctx.lineTo(M + innerW * 0.34, heroY + heroH);
	ctx.lineTo(M + innerW * 0.14, heroY + heroH);
	ctx.closePath();
	ctx.fill();
	ctx.globalAlpha = 1;
	const topLine = ctx.createLinearGradient(M, heroY, M + innerW, heroY);
	topLine.addColorStop(0, "rgba(34,211,238,0)");
	topLine.addColorStop(0.3, "rgba(34,211,238,0.95)");
	topLine.addColorStop(0.7, "rgba(244,114,182,0.95)");
	topLine.addColorStop(1, "rgba(244,114,182,0)");
	ctx.fillStyle = topLine;
	ctx.fillRect(M + 60, heroY, innerW - 120, 3);
	ctx.restore();

	const heroBorder = ctx.createLinearGradient(M, heroY, M + innerW, heroY + heroH);
	heroBorder.addColorStop(0, "rgba(34,211,238,0.85)");
	heroBorder.addColorStop(0.5, "rgba(139,92,246,0.70)");
	heroBorder.addColorStop(1, "rgba(244,114,182,0.85)");
	rr(ctx, M, heroY, innerW, heroH, 30);
	ctx.strokeStyle = heroBorder;
	ctx.lineWidth = 1.8;
	ctx.stroke();

	let avatar = null;
	if (avatarBuf) {
		try { avatar = await loadImage(avatarBuf); }
		catch (e) { avatar = null; }
	}
	const avCX = M + 108;
	const avCY = heroY + heroH / 2 + 2;
	const avR = 60;

	ctx.save();
	ctx.beginPath();
	ctx.arc(avCX, avCY, avR + 14, 0, Math.PI * 2);
	ctx.strokeStyle = "rgba(34,211,238,0.18)";
	ctx.lineWidth = 1.5;
	ctx.stroke();
	const ringGrad = ctx.createLinearGradient(avCX - avR, avCY - avR, avCX + avR, avCY + avR);
	ringGrad.addColorStop(0, "#22d3ee");
	ringGrad.addColorStop(0.55, "#a78bfa");
	ringGrad.addColorStop(1, "#f472b6");
	ctx.beginPath();
	ctx.arc(avCX, avCY, avR + 8, 0, Math.PI * 2);
	ctx.lineWidth = 5;
	ctx.strokeStyle = ringGrad;
	ctx.shadowColor = "#22d3ee";
	ctx.shadowBlur = 20;
	ctx.stroke();
	ctx.restore();

	ctx.save();
	ctx.beginPath();
	ctx.arc(avCX, avCY, avR, 0, Math.PI * 2);
	ctx.clip();
	if (avatar) {
		const s = Math.min(avatar.width, avatar.height);
		ctx.drawImage(avatar, (avatar.width - s) / 2, (avatar.height - s) / 2, s, s, avCX - avR, avCY - avR, avR * 2, avR * 2);
	}
	else {
		const avatarFill = ctx.createLinearGradient(avCX - avR, avCY - avR, avCX + avR, avCY + avR);
		avatarFill.addColorStop(0, "#0f2744");
		avatarFill.addColorStop(1, "#3b1d6e");
		ctx.fillStyle = avatarFill;
		ctx.fillRect(avCX - avR, avCY - avR, avR * 2, avR * 2);
		ctx.fillStyle = "#a5f3fc";
		ctx.font = font(66, "700", "HindSiliguri");
		ctx.textAlign = "center";
		ctx.fillText(String(name || "?").trim().charAt(0).toUpperCase() || "?", avCX, avCY + 24);
	}
	ctx.restore();

	const textX = avCX + avR + 36;
	const ringCX = W - M - 118;
	const ringCY = heroY + heroH / 2;
	const ringR = 64;
	const textMax = ringCX - ringR - 50 - textX;

	ctx.textAlign = "left";
	ctx.fillStyle = "#67e8f9";
	ctx.font = font(12.5, "700", "BeVietnamPro-Bold");
	ctx.fillText(fitText(ctx, "A L I Y A   V 4   •   D A I L Y   Q U E S T   B O A R D", textMax), textX, heroY + 46);

	ctx.save();
	ctx.fillStyle = "#f8fafc";
	ctx.font = font(40, "700", "HindSiliguri");
	ctx.shadowColor = "rgba(34,211,238,0.42)";
	ctx.shadowBlur = 16;
	ctx.fillText(fitText(ctx, name || "Facebook User", textMax), textX, heroY + 100);
	ctx.restore();

	ctx.fillStyle = "rgba(203,225,255,0.78)";
	ctx.font = font(14, "600", "BeVietnamPro-SemiBold");
	ctx.fillText(fitText(ctx, `UID ${uid}   •   ${dayKey()}`, textMax), textX, heroY + 132);

	const pillY = heroY + 158;
	const pillDoneW = 140;
	const pillReadyW = 118;
	const pillRewardW = 178;
	drawPill(ctx, textX, pillY, pillDoneW, 30, "rgba(34,211,238,0.14)", `${doneCount}/${tasks.length} DONE`, "#67e8f9");
	drawPill(ctx, textX + pillDoneW + 10, pillY, pillReadyW, 30, "rgba(251,191,36,0.14)", `${readyCount} READY`, "#fcd34d");
	drawPill(ctx, textX + pillDoneW + pillReadyW + 20, pillY, pillRewardW, 30, "rgba(244,114,182,0.14)", `TOTAL $${moneyText(FULL_CLEAR_REWARD)}`, "#f9a8d4");

	// completion ring
	ctx.textAlign = "center";
	ctx.fillStyle = "rgba(190,215,245,0.62)";
	ctx.font = font(10, "700", "BeVietnamPro-Bold");
	ctx.fillText("P R O G R E S S", ringCX, ringCY - ringR - 20);

	ctx.save();
	ctx.beginPath();
	ctx.arc(ringCX, ringCY, ringR, 0, Math.PI * 2);
	ctx.fillStyle = "rgba(4,10,24,0.55)";
	ctx.fill();
	ctx.lineWidth = 13;
	ctx.strokeStyle = "rgba(148,163,184,0.16)";
	ctx.beginPath();
	ctx.arc(ringCX, ringCY, ringR, 0, Math.PI * 2);
	ctx.stroke();
	const ringGrad2 = ctx.createLinearGradient(ringCX - ringR, ringCY - ringR, ringCX + ringR, ringCY + ringR);
	ringGrad2.addColorStop(0, "#22d3ee");
	ringGrad2.addColorStop(0.55, "#a78bfa");
	ringGrad2.addColorStop(1, "#f472b6");
	ctx.lineWidth = 13;
	ctx.lineCap = "round";
	ctx.strokeStyle = ringGrad2;
	ctx.shadowColor = "#22d3ee";
	ctx.shadowBlur = 18;
	ctx.beginPath();
	ctx.arc(ringCX, ringCY, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (pct / 100));
	ctx.stroke();
	ctx.restore();

	ctx.fillStyle = "#ffffff";
	ctx.font = font(32, "700", "BeVietnamPro-Bold");
	ctx.fillText(`${pct}%`, ringCX, ringCY + 4);
	ctx.fillStyle = "rgba(190,215,245,0.72)";
	ctx.font = font(10, "700", "BeVietnamPro-Bold");
	ctx.fillText("COMPLETE", ringCX, ringCY + 26);

	// ---------------- summary stat boxes ----------------
	const statGap = 16;
	const statW = (innerW - statGap * 3) / 4;
	const statDefs = [
		["QUESTS DONE", `${doneCount}/${tasks.length}`, "#67e8f9"],
		["CLAIMED", `${claimedCount}`, "#34d399"],
		["READY TO CLAIM", `${readyCount}`, "#fbbf24"],
		["TOTAL REWARD", `$${moneyText(FULL_CLEAR_REWARD)}`, "#f9a8d4"]
	];
	statDefs.forEach((s, i) => drawStatBox(ctx, M + i * (statW + statGap), statsY, statW, statsH, s[0], s[1], s[2]));

	// ---------------- section header ----------------
	const headBar = ctx.createLinearGradient(M, headY - 22, M, headY + 6);
	headBar.addColorStop(0, "#22d3ee");
	headBar.addColorStop(1, "#a78bfa");
	rr(ctx, M, headY - 22, 4, 28, 2);
	ctx.fillStyle = headBar;
	ctx.fill();

	ctx.textAlign = "left";
	ctx.fillStyle = "#ffffff";
	ctx.font = font(20, "700", "BeVietnamPro-Bold");
	ctx.fillText("TODAY'S QUESTS", M + 16, headY);

	ctx.fillStyle = "rgba(203,225,255,0.60)";
	ctx.font = font(12, "600", "BeVietnamPro-SemiBold");
	ctx.fillText(`${doneCount} finished  •  ${readyCount} ready to claim  •  reset daily`, M + 16, headY + 22);

	ctx.font = font(11, "700", "BeVietnamPro-Bold");
	const chipText = `${tasks.length} QUESTS`;
	const chipW = ctx.measureText(chipText).width + 34;
	drawPill(ctx, W - M - chipW, headY - 18, chipW, 30, "rgba(255,255,255,0.055)", chipText, "rgba(203,225,255,0.82)");

	// ---------------- quest cards ----------------
	const ACCENTS = ["#22d3ee", "#a78bfa", "#f472b6", "#34d399", "#fbbf24", "#60a5fa"];
	tasks.forEach((t, i) => {
		const done = Math.min(Number(state.progress[t.key] || 0), t.target);
		const st = statusOf(t, state);
		const ratio = Math.max(0, Math.min(1, done / Math.max(1, t.target)));
		const col = i % 3;
		const row = Math.floor(i / 3);
		const x = M + col * (cardW + gap);
		const y = gridY + row * (cardH + rowGap);
		const accent = ACCENTS[i % ACCENTS.length];
		const cardPct = Math.round(ratio * 100);

		// card body
		ctx.save();
		ctx.shadowColor = st.color;
		ctx.shadowBlur = st.complete ? 18 : 7;
		const cardFill = ctx.createLinearGradient(x, y, x + cardW, y + cardH);
		cardFill.addColorStop(0, "rgba(15,25,46,0.97)");
		cardFill.addColorStop(1, "rgba(8,13,27,0.97)");
		rr(ctx, x, y, cardW, cardH, 22);
		ctx.fillStyle = cardFill;
		ctx.fill();
		ctx.restore();

		// top accent line
		ctx.save();
		rr(ctx, x, y, cardW, cardH, 22);
		ctx.clip();
		const topAccent = ctx.createLinearGradient(x, y, x + cardW, y);
		topAccent.addColorStop(0, st.color);
		topAccent.addColorStop(1, "rgba(139,92,246,0.10)");
		ctx.fillStyle = topAccent;
		ctx.fillRect(x, y, cardW, 3);
		ctx.restore();

		// gradient border
		const cardBorder = ctx.createLinearGradient(x, y, x + cardW, y + cardH);
		cardBorder.addColorStop(0, st.color);
		cardBorder.addColorStop(1, "rgba(139,92,246,0.22)");
		rr(ctx, x, y, cardW, cardH, 22);
		ctx.strokeStyle = cardBorder;
		ctx.lineWidth = 1.4;
		ctx.stroke();

		// number badge
		const numFill = ctx.createLinearGradient(x + 16, y + 14, x + 60, y + 58);
		numFill.addColorStop(0, accent);
		numFill.addColorStop(1, "rgba(49,46,129,0.92)");
		rr(ctx, x + 16, y + 14, 44, 44, 14);
		ctx.fillStyle = numFill;
		ctx.fill();
		ctx.fillStyle = "#04131f";
		ctx.font = font(18, "700", "BeVietnamPro-Bold");
		ctx.textAlign = "center";
		ctx.fillText(pad2(i + 1), x + 38, y + 43);

		// status chip
		const labelW = st.label === "IN PROGRESS" ? 88 : (st.label === "CLAIMED" ? 76 : 60);
		const chipX = x + cardW - 16 - labelW;
		const chipY = y + 16;
		rr(ctx, chipX, chipY, labelW, 22, 11);
		ctx.fillStyle = st.bg;
		ctx.fill();
		rr(ctx, chipX, chipY, labelW, 22, 11);
		ctx.strokeStyle = st.color;
		ctx.globalAlpha = 0.55;
		ctx.lineWidth = 1;
		ctx.stroke();
		ctx.globalAlpha = 1;
		ctx.fillStyle = st.color;
		ctx.font = font(9.5, "700", "BeVietnamPro-Bold");
		ctx.textAlign = "center";
		ctx.fillText(st.label, chipX + labelW / 2, chipY + 15);

		// title + detail
		ctx.textAlign = "left";
		ctx.fillStyle = "#ffffff";
		ctx.font = font(18.5, "700", "HindSiliguri");
		ctx.fillText(fitText(ctx, t.title, cardW - 70 - labelW - 26), x + 70, y + 38);

		ctx.fillStyle = "rgba(203,225,255,0.72)";
		ctx.font = font(12, "600", "BeVietnamPro-SemiBold");
		ctx.fillText(fitText(ctx, t.detail, cardW - 88), x + 70, y + 60);

		// reward + count
		ctx.fillStyle = st.color;
		ctx.font = font(12.5, "700", "BeVietnamPro-Bold");
		ctx.fillText(`◆ $${moneyText(t.reward)}`, x + 18, y + 98);

		ctx.textAlign = "right";
		ctx.fillStyle = "rgba(235,246,255,0.86)";
		ctx.font = font(12, "700", "BeVietnamPro-Bold");
		ctx.fillText(`${done}/${t.target}   ${cardPct}%`, x + cardW - 18, y + 98);
		ctx.textAlign = "left";

		// progress bar
		const bx = x + 18;
		const by = y + cardH - 30;
		const bw = cardW - 36;
		const bh = 8;
		ctx.fillStyle = "rgba(255,255,255,0.10)";
		rr(ctx, bx, by, bw, bh, bh / 2);
		ctx.fill();
		if (ratio > 0) {
			const fillW = Math.max(bh, bw * ratio);
			const barFill = ctx.createLinearGradient(bx, by, bx + fillW, by);
			barFill.addColorStop(0, st.color);
			barFill.addColorStop(1, st.complete ? "#86efac" : accent);
			ctx.save();
			ctx.shadowColor = st.color;
			ctx.shadowBlur = 10;
			ctx.fillStyle = barFill;
			rr(ctx, bx, by, fillW, bh, bh / 2);
			ctx.fill();
			ctx.restore();
		}
	});

	// ---------------- footer ----------------
	const footerY = H - 74;
	rr(ctx, M, footerY, innerW, 44, 22);
	ctx.fillStyle = "rgba(8,14,28,0.92)";
	ctx.fill();
	const footerBorder = ctx.createLinearGradient(M, footerY, M + innerW, footerY + 44);
	footerBorder.addColorStop(0, "rgba(34,211,238,0.65)");
	footerBorder.addColorStop(0.5, "rgba(139,92,246,0.55)");
	footerBorder.addColorStop(1, "rgba(244,114,182,0.65)");
	rr(ctx, M, footerY, innerW, 44, 22);
	ctx.strokeStyle = footerBorder;
	ctx.lineWidth = 1.2;
	ctx.stroke();

	ctx.textAlign = "left";
	ctx.fillStyle = "rgba(190,215,245,0.58)";
	ctx.font = font(10, "700", "BeVietnamPro-Bold");
	ctx.fillText("C L A I M   R E W A R D S", M + 22, footerY + 27);

	let cmdX = M + 190;
	ctx.fillStyle = "#67e8f9";
	ctx.font = font(14, "700", "BeVietnamPro-Bold");
	const cmd1 = `${prefix}daily claim all`;
	ctx.fillText(cmd1, cmdX, footerY + 27);
	cmdX += ctx.measureText(cmd1).width + 24;
	ctx.fillStyle = "rgba(235,246,255,0.88)";
	ctx.font = font(13, "600", "BeVietnamPro-SemiBold");
	ctx.fillText(`•  ${prefix}daily claim 1-${tasks.length}`, cmdX, footerY + 27);

	ctx.textAlign = "right";
	ctx.fillStyle = "rgba(190,215,245,0.52)";
	ctx.font = font(10, "700", "BeVietnamPro-Bold");
	ctx.fillText("ALIYA V4  •  DAILY RESET", W - M - 22, footerY + 27);

	return canvas.toBuffer("image/png");
}

module.exports = {
	config: {
		name: "daily",
		aliases: ["dailyreward", "dly"],
		version: "4.1.0",
		author: "0xMr_King x ┃ Tanin Islam", //[span_98](start_span)[span_98](end_span)
		countDown: 5,
		role: 0,
		description: { en: "Daily reward and daily task card" }, //[span_99](start_span)[span_99](end_span)
		category: "game", //[span_100](start_span)[span_100](end_span)
		guide: { en: `{pn} | {pn} task | {pn} claim all | {pn} claim <1-${TASKS.length}>` }
	},

	onStart: async function ({ api, event, args, message, usersData, prefix }) {
		const { senderID, messageID, threadID, messageReply, mentions } = event; //[span_102](start_span)[span_102](end_span)
		const p = safePrefix(prefix); //[span_103](start_span)[span_103](end_span)
		const sub = String(args[0] || "").toLowerCase(); //[span_104](start_span)[span_104](end_span)
		if (usersData && typeof usersData.get === "function") {
			usersDataRef = usersData; //[span_105](start_span)[span_105](end_span)
			global.dailyUsersData = usersData;
		}

		const reply = body => (message && typeof message.reply === "function")
			? message.reply(body)
			: api.sendMessage(body, threadID, messageID); //[span_106](start_span)[span_106](end_span)

		try {
			const date = dayKey(); //[span_107](start_span)[span_107](end_span)
			const user = await usersData.get(senderID) || {}; //[span_108](start_span)[span_108](end_span)
			const state = ensureState(user); //[span_109](start_span)[span_109](end_span)
			await usersData.set(senderID, user.data.daily, "data.daily"); //[span_110](start_span)[span_110](end_span)

			if (!sub || sub === "info") {
				if (sub === "info")
					return reply(
						bold("DAILY INFO") + "\n" +
						bold("Reward") + `: ${moneyText(DAILY_REWARD.coin)} coin, ${DAILY_REWARD.exp} exp once per day\n` + //[span_111](start_span)[span_111](end_span)
						bold("Tasks") + `: ${TASKS.length} fixed tasks (${Math.ceil(TASKS.length / 2)} left, ${Math.floor(TASKS.length / 2)} right) with quiz games, reset every day\n` +
						bold("Full clear") + `: $${moneyText(FULL_CLEAR_REWARD)} total task rewards\n` +
						bold("View") + `: ${p}daily task\n` +
						bold("Claim") + `: ${p}daily claim all | ${p}daily claim <1-${TASKS.length}>`
					);

				if (state.lastDaily === date)
					return reply(bold("ALREADY RECEIVED") + "\nYou already claimed today's " + moneyText(DAILY_REWARD.coin) + " coin and " + DAILY_REWARD.exp + " exp.\nCome back tomorrow."); //[span_115](start_span)[span_115](end_span)

				state.lastDaily = date; //[span_116](start_span)[span_116](end_span)
				await usersData.set(senderID, user.data.daily, "data.daily"); //[span_119](start_span)[span_119](end_span)
				await usersData.addMoney(senderID, DAILY_REWARD.coin); //[span_117](start_span)[span_117](end_span)
				await usersData.set(senderID, Number(user.exp || 0) + DAILY_REWARD.exp, "exp"); //[span_118](start_span)[span_118](end_span)

				return reply(
					bold("DAILY REWARD CLAIMED") + "\n" +
					bold("User") + ": " + (user.name || "Facebook User") + "\n" + //[span_120](start_span)[span_120](end_span)
					bold("Coin") + ": +" + moneyText(DAILY_REWARD.coin) + "\n" + //[span_121](start_span)[span_121](end_span)
					bold("Exp") + ": +" + DAILY_REWARD.exp + "\n" + //[span_122](start_span)[span_122](end_span)
					bold("Made with") + " 🤍 " + bold("by") + " 0xMr_King x ┃ Tanin Islam" //[span_123](start_span)[span_123](end_span)
				);
			}

			if (sub === "task" || sub === "tasks") {
				let targetID = senderID; //[span_124](start_span)[span_124](end_span)
				if (mentions && Object.keys(mentions).length) targetID = Object.keys(mentions)[0]; //[span_125](start_span)[span_125](end_span)
				else if (args[1] && /^\d{5,}$/.test(args[1])) targetID = args[1]; //[span_126](start_span)[span_126](end_span)
				else if (messageReply && messageReply.senderID) { //[span_127](start_span)[span_127](end_span)
					const idInReply = String(messageReply.body || "").trim().match(/^\d{5,}$/); //[span_128](start_span)[span_128](end_span)
					targetID = idInReply ? idInReply[0] : String(messageReply.senderID); //[span_129](start_span)[span_129](end_span)
				}

				let target = user; //[span_130](start_span)[span_130](end_span)
				let targetState = state; //[span_131](start_span)[span_131](end_span)
				let name = user.name || "Facebook User"; //[span_132](start_span)[span_132](end_span)
				if (String(targetID) !== String(senderID)) { //[span_133](start_span)[span_133](end_span)
					target = await usersData.get(targetID) || {}; //[span_134](start_span)[span_134](end_span)
					targetState = ensureState(target); //[span_135](start_span)[span_135](end_span)
					name = (mentions && mentions[targetID]) || target.name || "Facebook User"; //[span_136](start_span)[span_136](end_span)
				}

				let buffer = null;
				try {
					const avatarBuf = await getAvatarBuffer(usersData, targetID); //[span_137](start_span)[span_137](end_span)
					buffer = await imageCard(name, targetID, TASKS, targetState, p, avatarBuf); //[span_138](start_span)[span_138](end_span)
				}
				catch (e) { buffer = null; } //[span_139](start_span)[span_139](end_span)

				if (buffer) {
					const cacheDir = path.join(__dirname, "cache"); //[span_140](start_span)[span_140](end_span)
					await fs.ensureDir(cacheDir); //[span_141](start_span)[span_141](end_span)
					const file = path.join(cacheDir, `daily_task_${Date.now()}.png`); //[span_142](start_span)[span_142](end_span)
					await fs.writeFile(file, buffer); //[span_143](start_span)[span_143](end_span)
					const payload = { body: TASK_CAPTION, attachment: fs.createReadStream(file) }; //[span_144](start_span)[span_144](end_span)
					return (message && typeof message.reply === "function")
						? message.reply(payload)
						: api.sendMessage(payload, threadID, messageID); //[span_145](start_span)[span_145](end_span)
				}
				return reply(TASK_CAPTION); //[span_146](start_span)[span_146](end_span)
			}

			if (sub === "claim") {
				const which = String(args[1] || "all").toLowerCase(); //[span_147](start_span)[span_147](end_span)
				let chosen;
				if (which === "all") chosen = TASKS; //[span_148](start_span)[span_148](end_span)
				else {
					const n = Number(which);
					if (!Number.isInteger(n) || n < 1 || n > TASKS.length)
						return reply(bold("INVALID TASK") + `\nUse ${p}daily claim all or ${p}daily claim 1 to ${TASKS.length}.`); //[span_149](start_span)[span_149](end_span)
					chosen = [TASKS[n - 1]]; //[span_150](start_span)[span_150](end_span)
				}

				const doneNames = [];
				let coin = 0;
				for (const t of chosen) { //[span_151](start_span)[span_151](end_span)
					const progress = Number(state.progress[t.key] || 0); //[span_152](start_span)[span_152](end_span)
					if (progress < t.target || state.claimed[t.key]) continue; //[span_153](start_span)[span_153](end_span)
					state.claimed[t.key] = true; //[span_154](start_span)[span_154](end_span)
					coin += t.reward; //[span_155](start_span)[span_155](end_span)
					doneNames.push(t); //[span_156](start_span)[span_156](end_span)
				}

				if (!doneNames.length)
					return reply(bold("NOTHING TO CLAIM") + "\nFinish the task first, or it was already claimed."); //[span_157](start_span)[span_157](end_span)

				await usersData.set(senderID, user.data.daily, "data.daily"); //[span_159](start_span)[span_159](end_span)
				await usersData.addMoney(senderID, coin); //[span_158](start_span)[span_158](end_span)

				let out = bold("TASK REWARD CLAIMED") + "\n"; //[span_160](start_span)[span_160](end_span)
				for (const t of doneNames) out += `  ${t.title} -> +${moneyText(t.reward)}\n`; //[span_161](start_span)[span_161](end_span)
				out += bold("Total") + `: +${moneyText(coin)}\n`; //[span_162](start_span)[span_162](end_span)
				out += bold("Made with") + " 🤍 " + bold("by") + " 0xMr_King x ┃ Tanin Islam"; //[span_163](start_span)[span_163](end_span)
				return reply(out); //[span_164](start_span)[span_164](end_span)
			}

			return reply(bold("DAILY COMMANDS") + "\n" +
				`${p}daily - claim ${moneyText(DAILY_REWARD.coin)} coin and ${DAILY_REWARD.exp} exp\n` +
				`${p}daily task - view your ${TASKS.length} daily tasks (full clear $${moneyText(FULL_CLEAR_REWARD)})\n` +
				`${p}daily claim all - claim all finished tasks\n` +
				`${p}daily claim 1 - claim task 1 to ${TASKS.length}`);
		} catch (err) {
			console.error("[daily]", err); //[span_169](start_span)[span_169](end_span)
			try { api.setMessageReaction("❌", messageID, () => {}, true); } //[span_170](start_span)[span_170](end_span)
			catch (e) { } //[span_171](start_span)[span_171](end_span)
			return reply(bold("DAILY ERROR") + "\n" + (err.message || err)); //[span_172](start_span)[span_172](end_span)
		}
	}
};
