// set bash title
process.stdout.write("\x1b]2;ALIYA OFFICIAL V4 - Made by 0xMr_King x ┃ Tanin Islam\x1b\x5c");
const defaultRequire = require;

function decode(text) {
	text = Buffer.from(text, 'hex').toString('utf-8');
	text = Buffer.from(text, 'hex').toString('utf-8');
	text = Buffer.from(text, 'base64').toString('utf-8');
	return text;
}

const gradient = defaultRequire("gradient-string");
const axios = defaultRequire("axios");
const path = defaultRequire("path");
const readline = defaultRequire("readline");
const fs = defaultRequire("fs-extra");
const toptp = defaultRequire("totp-generator");
const login = defaultRequire(`${process.cwd()}/fb-chat-api`);
const qr = new (defaultRequire("qrcode-reader"));
const Canvas = defaultRequire("canvas");
const https = defaultRequire("https");
const crypto = defaultRequire("crypto");

async function getName(userID) {
	try {
		const user = await axios.post(`https://www.facebook.com/api/graphql/?q=${`node(${userID}){name}`}`);
		return user.data[userID].name;
	}
	catch (error) {
		return null;
	}
}


function compareVersion(version1, version2) {
	const v1 = version1.split(".");
	const v2 = version2.split(".");
	for (let i = 0; i < 3; i++) {
		if (parseInt(v1[i]) > parseInt(v2[i]))
			return 1; // version1 > version2
		if (parseInt(v1[i]) < parseInt(v2[i]))
			return -1; // version1 < version2
	}
	return 0; // version1 = version2
}

const { writeFileSync, readFileSync, existsSync, watch } = require("fs-extra");
const stateBackup = require("./stateBackup");
const remoteState = require("./remoteState");
const blockGuard = require("./blockGuard");
const handlerWhenListenHasError = require("./handlerWhenListenHasError.js");
const checkLiveCookie = require("./checkLiveCookie.js");

// Facebook puts the checkpoint URL deep inside error.res.jsmods, not in
// error.message ("Not logged in"). Read the whole error before deciding that
// a session is only temporarily down - otherwise a checkpointed account keeps
// "starting" forever while the listener retries every minute.
function errorTextOf(error) {
	try {
		if (typeof error === "string") return error;
		const parts = [error && error.message, error && error.error];
		if (error && error.res) parts.push(JSON.stringify(error.res));
		return parts.filter(Boolean).join(" ");
	}
	catch (_e) {
		return String(error || "");
	}
}
// A temporary cookie/MQTT failure must never rotate the account. Only a real
// Facebook checkpoint / suspension / disabled account is allowed to do that.
function isSuspendedSession(error) {
	return /checkpoint|suspended|disabled account|account.*disabled|blocked account|account.*locked|confirm your identity|login approval|unusual activity|\/block\//i.test(errorTextOf(error));
}
// "Facebook blocked login" means the session/account is already flagged. Any
// further reconnects only dig the hole deeper, so we stop immediately.
function isFacebookBlocked(error) {
	return /blocked login|facebook blocked login|temporarily blocked|account.*blocked|too many (login )?attempts|rate limit/i.test(errorTextOf(error));
}
// 1357001 = "temporarily blocked from sending". This is NOT a dead session:
// the listener can still receive messages, only outgoing calls fail. Tearing
// the listener down here was the reason the bot looked offline for hours.
function isSendBlock(error) {
	if (!error) return false;
	if (error.code === 1357001 || error.isSendBlock) return true;
	return /1357001|blocked (from )?sending/i.test(errorTextOf(error));
}
const { callbackListenTime, storage5Message } = global.GoatBot;
const isDuplicateMessage = require("./messageDedupe.js").createMessageDedupe(storage5Message, { size: 50 });
const { log, logColor, getPrefix, createOraDots, jsonStringifyColor, getText, convertTime, colors, randomString } = global.utils;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Persistent login guard: survives process restarts (Termux kill, PM2
// restart, crash) so repeated restarts can never login-hammer the
// account. The same cookies must wait 15 minutes between login
// attempts, and a Facebook restriction persists until the state
// file actually changes (new stamp = new state pasted by the owner).
const LOGIN_GUARD_FILE = path.join(__dirname, "..", "..", "database", "data", "login-guard.json");
const LOGIN_MIN_GAP_MS = 15 * 60000;
function readLoginGuard() {
	try {
		if (fs.existsSync(LOGIN_GUARD_FILE)) return JSON.parse(fs.readFileSync(LOGIN_GUARD_FILE, "utf8")) || {};
	} catch (e) { /* a corrupted guard file is simply ignored */ }
	return {};
}
function writeLoginGuard(patch) {
	try {
		fs.writeFileSync(LOGIN_GUARD_FILE, JSON.stringify({ ...readLoginGuard(), ...patch }, null, 2));
	} catch (e) { /* the guard is best effort and must never break login */ }
}
function loginStampKey(appState) {
	// Identity of the actual cookie pair, hashed. The old
	// `${c_user}:${largestNumberInXs}` stamp made a restored/rotated state
	// collide with the dead one it replaced (same c_user, same largest xs
	// number), so the login guard treated the recovery retry as same-state
	// hammering and imposed the 15-minute cooldown on it. A different xs —
	// pasted, restored from MongoDB, or rotated by Facebook — is a new stamp
	// and bypasses the cooldown immediately, as originally intended.
	const basis = ["c_user", "xs", "datr", "fr", "sb", "i_user"].map(k => {
		const hit = (appState || []).find(c => c && c.key === k);
		return `${k}=${hit && hit.value != null ? hit.value : ""}`;
	}).join(";");
	return crypto.createHash("sha1").update(basis).digest("hex").slice(0, 16);
}
function currentStateStampKey() {
	try {
		const raw = fs.readFileSync(dirAccount, "utf8");
		try { return loginStampKey(JSON.parse(raw)); } catch (_) {}
		const dec = v => { try { return decodeURIComponent(v); } catch (_) { return v; } };
		const basis = ["c_user", "xs", "datr", "fr", "sb", "i_user"].map(k => {
			const m = raw.match(new RegExp(`(?:^|;\\s*)${k}=([^;]+)`));
			return `${k}=${m ? dec(m[1]) : ""}`;
		}).join(";");
		return crypto.createHash("sha1").update(basis).digest("hex").slice(0, 16);
	} catch (_) { return null; }
}

const currentVersion = require(`${process.cwd()}/package.json`).version;

function centerText(text, length) {
	const width = process.stdout.columns;
	const leftPadding = Math.floor((width - (length || text.length)) / 2);
	const rightPadding = width - leftPadding - (length || text.length);
	// Build the padded string using the calculated padding values
	const paddedString = ' '.repeat(leftPadding > 0 ? leftPadding : 0) + text + ' '.repeat(rightPadding > 0 ? rightPadding : 0);
	// Print the padded string to the terminal
	console.log(paddedString);
}

// logo
const titles = [
	[
		"╔══════════════════════════════════════╗",
		"║   A L I Y A   O F F I C I A L   V 4   ║",
		"║      G O A T B O T   V 4  E N G I N E      ║",
		"╚══════════════════════════════════════╝"
	],
	[
		"ALIYA OFFICIAL V4",
		"GOATBOT V4"
	],
	[
		"G O A T B O T  V 4 @" + currentVersion
	],
	[
		"GOATBOT V4"
	]
];
const maxWidth = process.stdout.columns;
const title = maxWidth > 58 ?
	titles[0] :
	maxWidth > 36 ?
		titles[1] :
		maxWidth > 26 ?
			titles[2] :
			titles[3];

console.log(gradient("#f5af19", "#f12711")(createLine(null, true)));
console.log();
for (const text of title) {
	const textColor = gradient("#FA8BFF", "#2BD2FF", "#2BFF88")(text);
	centerText(textColor, text.length);
}
let subTitle = `GoatBot V4@${currentVersion} - Aliya Official Messenger Bot`;
const subTitleArray = [];
if (subTitle.length > maxWidth) {
	while (subTitle.length > maxWidth) {
		let lastSpace = subTitle.slice(0, maxWidth).lastIndexOf(' ');
		lastSpace = lastSpace == -1 ? maxWidth : lastSpace;
		subTitleArray.push(subTitle.slice(0, lastSpace).trim());
		subTitle = subTitle.slice(lastSpace).trim();
	}
	subTitle ? subTitleArray.push(subTitle) : '';
}
else {
	subTitleArray.push(subTitle);
}
const author = ("Made by 0xMr_King x ┃ Tanin Islam");
const srcUrl = ("Powered by Aliya.js V4");
const fakeRelease = ("ALL VERSIONS NOT RELEASED HERE ARE FAKE");
for (const t of subTitleArray) {
	const textColor2 = gradient("#9F98E8", "#AFF6CF")(t);
	centerText(textColor2, t.length);
}
centerText(gradient("#9F98E8", "#AFF6CF")(author), author.length);
centerText(gradient("#9F98E8", "#AFF6CF")(srcUrl), srcUrl.length);
centerText(gradient("#f5af19", "#f12711")(fakeRelease), fakeRelease.length);

let widthConsole = process.stdout.columns;
if (widthConsole > 50)
	widthConsole = 50;

function createLine(content, isMaxWidth = false) {
	if (!content)
		return Array(isMaxWidth ? process.stdout.columns : widthConsole).fill("─").join("");
	else {
		content = ` ${content.trim()} `;
		const lengthContent = content.length;
		const lengthLine = isMaxWidth ? process.stdout.columns - lengthContent : widthConsole - lengthContent;
		let left = Math.floor(lengthLine / 2);
		if (left < 0 || isNaN(left))
			left = 0;
		const lineOne = Array(left).fill("─").join("");
		return lineOne + content + lineOne;
	}
}

const character = createLine();

const clearLines = (n) => {
	for (let i = 0; i < n; i++) {
		const y = i === 0 ? null : -1;
		process.stdout.moveCursor(0, y);
		process.stdout.clearLine(1);
	}
	process.stdout.cursorTo(0);
	process.stdout.write('');
};

async function input(prompt, isPassword = false) {
	const rl = readline.createInterface({
		input: process.stdin,
		output: process.stdout
	});

	if (isPassword)
		rl.input.on("keypress", function () {
			// get the number of characters entered so far:
			const len = rl.line.length;
			// move cursor back to the beginning of the input:
			readline.moveCursor(rl.output, -len, 0);
			// clear everything to the right of the cursor:
			readline.clearLine(rl.output, 1);
			// replace the original input with asterisks:
			for (let i = 0; i < len; i++) {
				rl.output.write("*");
			}
		});

	return new Promise(resolve => rl.question(prompt, ans => {
		rl.close();
		resolve(ans);
	}));
}

qr.readQrCode = async function (filePath) {
	const image = await Canvas.loadImage(filePath);
	const canvas = Canvas.createCanvas(image.width, image.height);
	const ctx = canvas.getContext("2d");
	ctx.drawImage(image, 0, 0);
	const data = ctx.getImageData(0, 0, image.width, image.height);
	let value;
	qr.callback = function (error, result) {
		if (error)
			throw error;
		value = result;
	};
	qr.decode(data);
	return value.result;
};

const { dirAccount } = global.client;
// const { config, configCommands } = global.GoatBot;
const { facebookAccount } = global.GoatBot.config;

function responseUptimeSuccess(req, res) {
	res.type('json').send({
		status: "success",
		uptime: process.uptime(),
		unit: "seconds"
	});
}

function responseUptimeError(req, res) {
	res.status(500).type('json').send({
		status: "error",
		uptime: process.uptime(),
		statusAccountBot: global.statusAccountBot
	});
}

function checkAndTrimString(string) {
	if (typeof string == "string")
		return string.trim();
	return string;
}

function filterKeysAppState(appState) {
	if (!Array.isArray(appState)) return [];
	// Keep only real session cookies. Sakura uses this exact allowlist; the
	// extra dbln/wd/vpd/ps_l/ps_n entries in a pasted state are stale browser
	// cookies with flattened domain/path and can invalidate a fresh login.
	// Deduplicate by key: the jar holds one fr for facebook.com and one for
	// messenger.com, and writing both makes the saved state ambiguous.
	const allowed = ["c_user", "xs", "datr", "fr", "sb", "i_user"];
	const seen = new Set();
	return appState.filter(item => {
		if (!item || !item.key || !allowed.includes(item.key) || seen.has(item.key)) return false;
		seen.add(item.key);
		return true;
	});
}

global.responseUptimeCurrent = responseUptimeSuccess;
global.responseUptimeSuccess = responseUptimeSuccess;
global.responseUptimeError = responseUptimeError;

global.statusAccountBot = 'good';
let changeFbStateByCode = false;
let latestChangeContentAccount = fs.statSync(dirAccount).mtimeMs;
let lastWrittenStateRaw = "";
let selfWriteUntil = 0;
// The cookies this process is actually running on. Facebook rotates the
// session (and we persist it) right after login, so account.txt no longer
// matches the appState captured at startup. Without this, a listener retry
// saw its OWN refreshed state as "a new account" and aborted recovery,
// leaving the bot silently offline. Updated on every bot-owned write.
let activeSessionStampKey = null;
let dashBoardIsRunning = false;
let accountReloginTimer = null;

// Compare the actual cookies, not just mtime. Git deploys / editors can touch
// account.txt without changing the session; that must never cause a relogin.
function stateCookies(state) {
	const out = new Map();
	const cookies = Array.isArray(state) ? state : (state && state.cookies) || [];
	for (const c of cookies) {
		if (c && c.key != null) out.set(String(c.key), String(c.value == null ? "" : c.value));
	}
	return out;
}

function sameAppState(a, b) {
	try {
		const pa = typeof a === "string" ? JSON.parse(a || "[]") : a;
		const pb = typeof b === "string" ? JSON.parse(b || "[]") : b;
		const ca = stateCookies(pa);
		const cb = stateCookies(pb);
		if (ca.size !== cb.size) return false;
		for (const [k, v] of ca) if (cb.get(k) !== v) return false;
		return true;
	}
	catch (_) {
		return false;
	}
}

// Facebook's xs cookie carries an expiry stamp that grows with each rotation.
// The newest state wins: a deploy-reset account.txt must be replaced by the
// rotated copy, but a freshly pasted state must never be overwritten by an
// older saved one.
function stateStamp(state) {
	try {
		const raw = typeof state === "string" ? JSON.parse(state || "[]") : state;
		const cookies = Array.isArray(raw) ? raw : (raw && raw.cookies) || [];
		const hit = cookies.find(c => c && c.key === "xs");
		if (!hit || hit.value == null) return 0;
		let value = String(hit.value);
		try { value = decodeURIComponent(value); } catch (_e) { /* keep raw */ }
		const numbers = value.match(/\d{9,}/g);
		return numbers ? Math.max(...numbers.map(Number)) : 0;
	}
	catch (_) {
		return 0;
	}
}

// Every write the bot itself makes to account.txt goes through here. We keep
// the exact raw content so the file watcher can recognise self-writes even if
// mtime was changed later by a deploy/sync.
function writeOwnAppState(state, why) {
	const clean = filterKeysAppState(state);
	if (!clean.length) return false;
	// Remember the identity of the state this process is now using, even if
	// the cookies are unchanged (then the stamp is the same anyway).
	activeSessionStampKey = loginStampKey(clean);
	const raw = JSON.stringify(clean, null, 2);
	// Do not touch mtime when Facebook returned the same cookies we already
	// have. A needless rewrite looks like an external state change to the
	// watcher and can trigger an unnecessary process restart.
	try {
		if (fs.existsSync(dirAccount) && sameAppState(raw, fs.readFileSync(dirAccount, "utf-8"))) return false;
	}
	catch (_) {}
	changeFbStateByCode = true;
	selfWriteUntil = Date.now() + 5000;
	try {
		writeFileSync(dirAccount, raw);
		lastWrittenStateRaw = raw;
		stateBackup.save(clean);
		// Keep a durable copy for hosts whose disk is reset on deploy/restart.
		Promise.resolve().then(() => remoteState.save(clean)).catch(() => { });
		latestChangeContentAccount = fs.statSync(dirAccount).mtimeMs;
		return true;
	}
	finally {
		setTimeout(() => { changeFbStateByCode = false; }, 5000);
	}
}

function scheduleAccountRelogin(reason) {
	if (accountReloginTimer || global.__aliyaReloginBusy) return;
	global.__aliyaReloginBusy = true;
	// A pasted state must REPLACE the process, not add a second login inside
	// it. Two live MQTT sessions with the same cookies are the fastest way to
	// get the account checkpointed or suspended. Code 7 asks the supervisor
	// for one clean restart that reads the new account.txt from scratch.
	global.__aliyaOutsideStatePending = true;
	// The old session must never reconnect again: cancel any pending
	// listener retry and suppress new ones, then close the old socket
	// before exiting so the new process is the only live session.
	global.__aliyaSuppressListenerRetry = true;
	if (global.__aliyaListenerRetryTimer) {
		clearTimeout(global.__aliyaListenerRetryTimer);
		global.__aliyaListenerRetryTimer = null;
	}
	accountReloginTimer = setTimeout(async () => {
		accountReloginTimer = null;
		log.info("LOGIN FACEBOOK", `${reason}. Restarting the bot with the new account.txt state.`);
		try {
			await Promise.race([
				stopListening(),
				new Promise(resolve => setTimeout(resolve, 5000))
			]);
		}
		catch (_e) { /* the listener is best-effort; the process exit is not */ }
		process.exit(7);
	}, 1500);
}


async function getAppStateFromEmail(spin = { _start: () => { }, _stop: () => { } }, facebookAccount) {
	const { email, password, userAgent, proxy } = facebookAccount;
	const getFbstate = require(process.env.NODE_ENV === 'development' ? "./getFbstate1.dev.js" : "./getFbstate1.js");
	let code2FATemp;
	let appState;
	try {
		try {
			appState = await getFbstate(checkAndTrimString(email), checkAndTrimString(password), userAgent, proxy);
			spin._stop();
		}
		catch (err) {
			if (err.continue) {
				let tryNumber = 0;
				let isExit = false;

				await (async function submitCode(message) {
					if (message && isExit) {
						spin._stop();
						log.error("LOGIN FACEBOOK", message);
						throw new Error(message);
					}

					if (message) {
						spin._stop();
						log.warn("LOGIN FACEBOOK", message);
					}

					if (facebookAccount["2FASecret"] && tryNumber == 0) {
						switch (['.png', '.jpg', '.jpeg'].some(i => facebookAccount["2FASecret"].endsWith(i))) {
							case true:
								code2FATemp = (await qr.readQrCode(`${process.cwd()}/${facebookAccount["2FASecret"]}`)).replace(/.*secret=(.*)&digits.*/g, '$1');
								break;
							case false:
								code2FATemp = facebookAccount["2FASecret"];
								break;
						}
					}
					else {
						spin._stop();
						code2FATemp = await input("> Enter 2FA code or secret: ");
						readline.moveCursor(process.stderr, 0, -1);
						readline.clearScreenDown(process.stderr);
					}

					const code2FA = isNaN(code2FATemp) ?
						toptp(
							code2FATemp.normalize("NFD")
								.toLowerCase()
								.replace(/[\u0300-\u036f]/g, "")
								.replace(/[đ|Đ]/g, (x) => x == "đ" ? "d" : "D")
								.replace(/\(|\)|\,/g, "")
								.replace(/ /g, "")
						) :
						code2FATemp;
					spin._start();
					try {
						appState = JSON.parse(JSON.stringify(await err.continue(code2FA)));
						appState = appState.map(item => ({
							key: item.key,
							value: item.value,
							domain: item.domain,
							path: item.path,
							hostOnly: item.hostOnly,
							creation: item.creation,
							lastAccessed: item.lastAccessed
						})).filter(item => item.key);
						spin._stop();
					}
					catch (err) {
						tryNumber++;
						if (!err.continue)
							isExit = true;
						await submitCode(err.message);
					}
				})(err.message);
			}
			else
				throw err;
		}
	}
	catch (err) {
		const loginMbasic = require(process.env.NODE_ENV === 'development' ? "./loginMbasic.dev.js" : "./loginMbasic.js");
		if (facebookAccount["2FASecret"]) {
			switch (['.png', '.jpg', '.jpeg'].some(i => facebookAccount["2FASecret"].endsWith(i))) {
				case true:
					code2FATemp = (await qr.readQrCode(`${process.cwd()}/${facebookAccount["2FASecret"]}`)).replace(/.*secret=(.*)&digits.*/g, '$1');
					break;
				case false:
					code2FATemp = facebookAccount["2FASecret"];
					break;
			}
		}

		appState = await loginMbasic({
			email,
			pass: password,
			twoFactorSecretOrCode: code2FATemp,
			userAgent,
			proxy
		});

		appState = appState.map(item => {
			item.key = item.name;
			delete item.name;
			return item;
		});
		appState = filterKeysAppState(appState);
	}

	global.GoatBot.config.facebookAccount['2FASecret'] = code2FATemp || "";
	writeFileSync(global.client.dirConfig, JSON.stringify(global.GoatBot.config, null, 2));
	return appState;
}

function isNetScapeCookie(cookie) {
	if (typeof cookie !== 'string')
		return false;
	return /(.+)\t(1|TRUE|true)\t([\w\/.-]*)\t(1|TRUE|true)\t\d+\t([\w-]+)\t(.+)/i.test(cookie);
	// match
}

function netScapeToCookies(cookieData) {
	const cookies = [];
	const lines = cookieData.split('\n');
	lines.forEach((line) => {
		if (line.trim().startsWith('#')) {
			return;
		}
		const fields = line.split('\t').map((field) => field.trim()).filter((field) => field.length > 0);
		if (fields.length < 7) {
			return;
		}
		const cookie = {
			key: fields[5],
			value: fields[6],
			domain: fields[0],
			path: fields[2],
			hostOnly: fields[1] === 'TRUE',
			creation: new Date(fields[4] * 1000).toISOString(),
			lastAccessed: new Date().toISOString()
		};
		cookies.push(cookie);
	});
	return cookies;
}

function pushI_user(appState, value) {
	appState.push({
		key: "i_user",
		value: value || facebookAccount.i_user,
		domain: "facebook.com",
		path: "/",
		hostOnly: false,
		creation: new Date().toISOString(),
		lastAccessed: new Date().toISOString()
	});
	return appState;
}

let spin;
async function getAppStateToLogin(loginWithEmail) {
	let appState = [];
	if (loginWithEmail)
		return await getAppStateFromEmail(undefined, facebookAccount);
	if (!existsSync(dirAccount))
		return log.error("LOGIN FACEBOOK", getText('login', 'notFoundDirAccount', colors.green(dirAccount)));
	const accountText = readFileSync(dirAccount, "utf8");

	try {
		const splitAccountText = accountText.replace(/\|/g, '\n').split('\n').map(i => i.trim()).filter(i => i);
		// is token full permission
		if (accountText.startsWith('EAAAA')) {
			try {
				spin = createOraDots(getText('login', 'loginToken'));
				spin._start();
				appState = await require('./getFbstate.js')(accountText);
			}
			catch (err) {
				err.name = "TOKEN_ERROR";
				throw err;
			}
		}
		// is cookie string
		else {
			if (accountText.match(/^(?:\s*\w+\s*=\s*[^;]*;?)+/)) {
				spin = createOraDots(getText('login', 'loginCookieString'));
				spin._start();
				appState = accountText.split(';')
					.map(i => {
						const [key, value] = i.split('=');
						return {
							key: (key || "").trim(),
							value: (value || "").trim(),
							domain: "facebook.com",
							path: "/",
							hostOnly: true,
							creation: new Date().toISOString(),
							lastAccessed: new Date().toISOString()
						};
					})
					.filter(i => i.key && i.value && i.key != "x-referer");
			}
			// is netscape cookie
			else if (isNetScapeCookie(accountText)) {
				spin = createOraDots(getText('login', 'loginCookieNetscape'));
				spin._start();
				appState = netScapeToCookies(accountText);
			}
			else if (
				(splitAccountText.length == 2 || splitAccountText.length == 3) &&
				!splitAccountText.slice(0, 2).map(i => i.trim()).some(i => i.includes(' '))
			) {
				// bug if account.txt is "[]"
				global.GoatBot.config.facebookAccount.email = splitAccountText[0]; // bug here=> email is "["
				global.GoatBot.config.facebookAccount.password = splitAccountText[1]; // bug here=> password is "]"
				if (splitAccountText[2]) {
					const code2FATemp = splitAccountText[2].replace(/ /g, "");
					global.GoatBot.config.facebookAccount['2FASecret'] = code2FATemp;
				}
				writeFileSync(global.client.dirConfig, JSON.stringify(global.GoatBot.config, null, 2));
			}
			// is json (cookies or appstate)
			else {
				try {
					spin = createOraDots(getText('login', 'loginCookieArray'));
					spin._start();
					appState = JSON.parse(accountText);
				}
				catch (err) {
					const error = new Error(`${path.basename(dirAccount)} is invalid`);
					error.name = "ACCOUNT_ERROR";
					throw error;
				}
				if (appState.some(i => i.name))
					appState = appState.map(i => {
						i.key = i.name;
						delete i.name;
						return i;
					});
				else if (!appState.some(i => i.key)) {
					const error = new Error(`${path.basename(dirAccount)} is invalid`);
					error.name = "ACCOUNT_ERROR";
					throw error;
				}
				appState = appState
					.map(item => ({
						...item,
						domain: "facebook.com",
						path: "/",
						hostOnly: false,
						creation: new Date().toISOString(),
						lastAccessed: new Date().toISOString()
					}))
					.filter(i => i.key && i.value && i.key != "x-referer");
			}
			/*if (!await checkLiveCookie(appState.map(i => i.key + "=" + i.value).join("; "), facebookAccount.userAgent)) {
				const error = new Error("Cookie is invalid");
				error.name = "COOKIE_INVALID";
				throw error;
			}*/
		}
	}
	catch (err) {
		spin && spin._stop();
		let {
			email,
			password
		} = facebookAccount;
		if (err.name === "TOKEN_ERROR")
			log.err("LOGIN FACEBOOK", getText('login', 'tokenError', colors.green("EAAAA..."), colors.green(dirAccount)));
		else if (err.name === "COOKIE_INVALID")
			log.err("LOGIN FACEBOOK", getText('login', 'cookieError'));

		if (!email || !password) {
			log.warn("LOGIN FACEBOOK", getText('login', 'cannotFindAccount'));
			const rl = readline.createInterface({
				input: process.stdin,
				output: process.stdout
			});
			const options = [
				getText('login', 'chooseAccount'),
				getText('login', 'chooseToken'),
				getText('login', 'chooseCookieString'),
				getText('login', 'chooseCookieArray')
			];
			let currentOption = 0;
			await new Promise((resolve) => {
				const character = '>';
				function showOptions() {
					rl.output.write(`\r${options.map((option, index) => index === currentOption ? colors.blueBright(`${character} (${index + 1}) ${option}`) : `  (${index + 1}) ${option}`).join('\n')}\u001B`);
					rl.write('\u001B[?25l'); // hides cursor
				}
				rl.input.on('keypress', (_, key) => {
					if (key.name === 'up') {
						currentOption = (currentOption - 1 + options.length) % options.length;
					}
					else if (key.name === 'down') {
						currentOption = (currentOption + 1) % options.length;
					}
					else if (!isNaN(key.name)) {
						const number = parseInt(key.name);
						if (number >= 0 && number <= options.length)
							currentOption = number - 1;
						process.stdout.write('\033[1D'); // delete the character
					}
					else if (key.name === 'enter' || key.name === 'return') {
						rl.input.removeAllListeners('keypress');
						rl.close();
						clearLines(options.length + 1);
						showOptions();
						resolve();
					}
					else {
						process.stdout.write('\033[1D'); // delete the character
					}

					clearLines(options.length);
					showOptions();
				});
				showOptions();
			});

			rl.write('\u001B[?25h\n'); // show cursor 
			clearLines(options.length + 1);
			log.info("LOGIN FACEBOOK", getText('login', 'loginWith', options[currentOption]));

			if (currentOption == 0) {
				email = await input(`${getText('login', 'inputEmail')} `);
				password = await input(`${getText('login', 'inputPassword')} `, true);
				const twoFactorAuth = await input(`${getText('login', 'input2FA')} `);
				facebookAccount.email = email || '';
				facebookAccount.password = password || '';
				facebookAccount['2FASecret'] = twoFactorAuth || '';
				writeFileSync(global.client.dirConfig, JSON.stringify(global.GoatBot.config, null, 2));
			}
			else if (currentOption == 1) {
				const token = await input(getText('login', 'inputToken') + " ");
				writeFileSync(global.client.dirAccount, token);
			}
			else if (currentOption == 2) {
				const cookie = await input(getText('login', 'inputCookieString') + " ");
				writeFileSync(global.client.dirAccount, cookie);
			}
			else {
				const cookie = await input(getText('login', 'inputCookieArray') + " ");
				writeFileSync(global.client.dirAccount, JSON.stringify(JSON.parse(cookie), null, 2));
			}
			return await getAppStateToLogin();
		}

		log.info("LOGIN FACEBOOK", getText('login', 'loginPassword'));
		log.info("ACCOUNT INFO", `Email: ${facebookAccount.email}, I_User: ${facebookAccount.i_user || "(empty)"}`);
		spin = createOraDots(getText('login', 'loginPassword'));
		spin._start();

		try {
			appState = await getAppStateFromEmail(spin, facebookAccount);
			spin._stop();
		}
		catch (err) {
			spin._stop();
			log.err("LOGIN FACEBOOK", getText('login', 'loginError'), err.message, err);
			throw err;
		}
	}
	return appState;
}

function stopListening(keyListen) {
	keyListen = keyListen || Object.keys(callbackListenTime).pop();
	return new Promise((resolve) => {
		global.GoatBot.fcaApi.stopListening?.(() => {
			if (callbackListenTime[keyListen]) {
				// callbackListenTime[keyListen || Object.keys(callbackListenTime).pop()]("Connection closed by user.");
				callbackListenTime[keyListen] = () => { };
			}
			resolve();
		}) || resolve();
	});
}

// function removeListener(keyListen) {
// 	keyListen = keyListen || Object.keys(callbackListenTime).pop();
// 	if (callbackListenTime[keyListen])
// 		callbackListenTime[keyListen] = () => { };
// }

// Retry the same single account instead of exiting the process. Facebook
// sometimes rejects a cookie/login for a few minutes even when the account is
// still logged in; exiting here was the main reason the bot kept going offline.
let loginRetryTimer = null;
let loginRetryAttempt = 0;
// A checkpoint / suspension / "blocked login" is Facebook telling the account
// to stop. Retrying it every 30 minutes keeps the restriction alive, so each
// restricted retry waits much longer and after the last one we stop logging in
// until account.txt changes (the file watcher restarts the bot with a new state).
let restrictedRetryAttempt = 0;
const RESTRICTED_RETRY_DELAYS_MS = [30, 60, 120, 240, 480].map(min => min * 60 * 1000);
// A rejected (dead) cookie will not come back by retrying. After a few
// spaced attempts, stop knocking on Facebook and simply wait for a new state.
let stateRejectedAttempts = 0;
const MAX_STATE_REJECTED_ATTEMPTS = 2;
// Sending blocks (1357001) are cumulative: hammering the send endpoint keeps
// the restriction alive. Wait longer after each block and reset only after a
// quiet half hour.
let sendBlockCount = 0;
let sendBlockLastAt = 0;
function nextSendBlockPauseMs() {
	const now = Date.now();
	if (now - sendBlockLastAt > 30 * 60 * 1000) sendBlockCount = 0;
	sendBlockLastAt = now;
	sendBlockCount++;
	const minutes = Math.min(60, 5 * Math.pow(2, Math.min(sendBlockCount - 1, 5)));
	return minutes * 60 * 1000;
}
function scheduleLoginRetry(reason, delayMs = 120000) {
	if (loginRetryTimer) return;
	global.__aliyaStartBusy = false;
	global.statusAccountBot = 'can\'t login';
	// Never hammer Facebook with the same rejected cookies. A checkpoint,
	// suspension or rejected state is a signal to slow down, not to retry
	// every three minutes until the account is disabled.
	loginRetryAttempt++;
	const base = Math.max(120000, Number(delayMs) || 120000);
	// A rejected state or a Facebook block is not a transient network blip.
	// Allow it to wait hours instead of forcing another login every 30 min.
	const cap = /blocked|rejected|restricted|checkpoint|suspension/i.test(reason)
		? 6 * 60 * 60 * 1000
		: 30 * 60 * 1000;
	const delay = Math.min(base * Math.pow(2, loginRetryAttempt - 1), Math.max(cap, base));
	log.warn("LOGIN FACEBOOK", `Retrying the same account in ${Math.round(delay / 1000)}s (${reason}).`);
	loginRetryTimer = setTimeout(() => {
		loginRetryTimer = null;
		startBot().catch(err => {
			log.err("LOGIN FACEBOOK", "Login retry failed", err);
			scheduleLoginRetry("retry failed", 300000);
		});
	}, delay);
	if (typeof loginRetryTimer.unref === "function") loginRetryTimer.unref();
}

// Checkpoint / suspension / blocked login: back off for hours, then stop
// logging in at all. The account.txt watcher restarts the bot as soon as the
// owner pastes a fresh state, so nothing is lost by waiting.
function scheduleRestrictedRetry(reason) {
	// A restriction must win over any short retry that is already queued.
	if (loginRetryTimer) {
		clearTimeout(loginRetryTimer);
		loginRetryTimer = null;
	}
	global.__aliyaStartBusy = false;
	global.statusAccountBot = 'can\'t login';
	// Show the dashboard as offline for the whole wait, not only after the
	// last attempt: the listener is gone until a retry succeeds.
	if (process.send) {
		try {
			process.send({ type: "ALL_ACCOUNTS_FAILED", reason });
			global.__aliyaMarkedOffline = true;
		}
		catch (_e) { /* supervisor gone */ }
	}
	restrictedRetryAttempt++;
	const index = restrictedRetryAttempt - 1;
	if (index >= RESTRICTED_RETRY_DELAYS_MS.length) {
		log.err(
			"LOGIN FACEBOOK",
			`Facebook reported ${reason} ${restrictedRetryAttempt - 1} times. Automatic logins are paused so the restriction is not extended. ` +
			"Paste a fresh account.txt state (or update ACCOUNT_TXT) to start again."
		);
		writeLoginGuard({ restrictedUntil: 253402300799999 });
		if (process.send) {
			try {
				process.send({ type: "ALL_ACCOUNTS_FAILED", reason });
				global.__aliyaMarkedOffline = true;
			}
			catch (_e) { /* supervisor gone */ }
		}
		return;
	}
	const delay = RESTRICTED_RETRY_DELAYS_MS[index];
	writeLoginGuard({ restrictedUntil: Date.now() + delay });
	log.warn(
		"LOGIN FACEBOOK",
		`Facebook reported ${reason}. Waiting ${Math.round(delay / 60000)} min before the next login attempt ` +
		`(${restrictedRetryAttempt}/${RESTRICTED_RETRY_DELAYS_MS.length}).`
	);
	loginRetryTimer = setTimeout(() => {
		loginRetryTimer = null;
		startBot().catch(err => {
			log.err("LOGIN FACEBOOK", "Login retry failed", err);
			scheduleRestrictedRetry(reason);
		});
	}, delay);
	if (typeof loginRetryTimer.unref === "function") loginRetryTimer.unref();
}

async function startBot(loginWithEmail) {
	// A live listener already owns the session. Re-logging in on top of it is
	// the fastest way to make Facebook invalidate the cookies, so only the
	// listener retry loop may reconnect while the bot is healthy.
	if (!loginWithEmail && global.GoatBot && global.GoatBot.Listening && global.statusAccountBot === "good") {
		log.warn("LOGIN FACEBOOK", "A live listener already owns this session; skipping a duplicate login.");
		return;
	}
	// Never build a second login on top of a live one. A duplicate session is
	// what turns a fresh account into a checkpoint/suspension on the spot.
	if (global.__aliyaStartBusy) {
		log.warn("LOGIN FACEBOOK", "Login already in progress; ignoring a duplicate start.");
		return;
	}
	global.__aliyaStartBusy = true;
	// A new login owns the listener now. Drop any retry from the old session so
	// it cannot open a second socket with stale cookies.
	if (global.__aliyaListenerRetryTimer) {
		clearTimeout(global.__aliyaListenerRetryTimer);
		global.__aliyaListenerRetryTimer = null;
	}
	if (global.__aliyaReadyResetTimer) {
		clearTimeout(global.__aliyaReadyResetTimer);
		global.__aliyaReadyResetTimer = null;
	}
	// A new login owns the socket. Drop the old listener-restart hook so a
	// late MQTT error from the previous session cannot touch the new one.
	global.__aliyaRestartListener = null;
	global.__aliyaListenerRestarting = false;
	console.log(colors.hex("#f5ab00")(createLine("START LOGGING IN", true)));
	const currentVersion = require("../../package.json").version;
	// A version lookup is not part of the login. If GitHub is slow or blocked,
	// continue with the current build instead of leaving the process offline.
	let tooOldVersion = "0.0.0";
	try {
		const versionRes = await axios.get(
			"https://raw.githubusercontent.com/ntkhang03/Goat-Bot-V2-Storage/main/tooOldVersions.txt",
			{ timeout: 15000 }
		);
		tooOldVersion = String(versionRes.data || "0.0.0").trim() || "0.0.0";
	}
	catch (err) {
		log.warn("VERSION", `Version check skipped: ${err.message || err}`);
	}
	// nếu version cũ hơn
	if (tooOldVersion && [-1, 0].includes(compareVersion(currentVersion, tooOldVersion))) {
		log.warn("VERSION", getText('version', 'tooOldVersion', colors.yellowBright('node update')));
	}
	/* { CHECK ORIGIN CODE } */

	if (global.GoatBot.Listening)
		await stopListening();

	log.info("LOGIN FACEBOOK", getText('login', 'currentlyLogged'));

	// A failed email/2FA login is recoverable: never let it kill the process.
	// Retry the same single account with back-off instead.
	let appState;
	try {
		appState = await getAppStateToLogin(loginWithEmail);
	}
	catch (err) {
		log.err("LOGIN FACEBOOK", "Could not read the Facebook state.", err && (err.message || err));
		return scheduleLoginRetry("state read failed", 300000);
	}
	appState = filterKeysAppState(appState);
	if (!appState.length) {
		log.err("LOGIN FACEBOOK", "account.txt has no usable session cookies. Waiting for a fresh state.");
		return scheduleLoginRetry("empty state", 300000);
	}
		// Persistent login guard (survives restarts): the same cookies cannot
	// login-hammer Facebook. A freshly pasted state has a new stamp and
	// bypasses the guard immediately.
	const stampKeyNow = loginStampKey(appState);
	// Reset the live-session stamp for this attempt. A previous startBot may
	// have left the rotated post-login stamp behind.
	activeSessionStampKey = stampKeyNow;
	const loginGuard = readLoginGuard();
	if (loginGuard.stampKey === stampKeyNow) {
		if (loginGuard.restrictedUntil && loginGuard.restrictedUntil > Date.now()) {
			const waitMs = Math.min(loginGuard.restrictedUntil - Date.now(), 6 * 3600000);
			log.warn("LOGIN FACEBOOK", `Facebook restriction is still active for this session. Waiting ${Math.round(waitMs / 60000)} min instead of logging in again.`);
			return scheduleLoginRetry("facebook restricted (persistent guard)", waitMs);
		}
		if (loginGuard.lastAt) {
			const remainingMs = LOGIN_MIN_GAP_MS - (Date.now() - loginGuard.lastAt);
			if (remainingMs > 0) {
				log.warn("LOGIN FACEBOOK", `Login cooldown: last attempt ${Math.round((Date.now() - loginGuard.lastAt) / 60000)} min ago. Waiting ${Math.round(remainingMs / 60000)} min to protect the account.`);
				return scheduleLoginRetry("login cooldown", remainingMs);
			}
		}
	}
	writeLoginGuard({ lastAt: Date.now(), stampKey: stampKeyNow, restrictedUntil: loginGuard.stampKey === stampKeyNow ? (loginGuard.restrictedUntil || 0) : 0 });
	// Do NOT write account.txt on startup or exit: rewriting the pasted state
	// can rotate xs. The single-account state is kept exactly as provided.
	// ——————————————————— LOGIN ———————————————————— //
	(function loginBot(appState) {
		global.GoatBot.commands = new Map();
		global.GoatBot.eventCommands = new Map();
		global.GoatBot.aliases = new Map();
		global.GoatBot.onChat = [];
		global.GoatBot.onEvent = [];
		global.GoatBot.onReply = new Map();
		global.GoatBot.onReaction = new Map();
		clearInterval(global.intervalRestartListenMqtt);
		delete global.intervalRestartListenMqtt;
		// The stamp of the cookies this listener is running on. It follows
		// bot-owned refreshes (writeOwnAppState); an external paste keeps a
		// different stamp and is still treated as a new account.
		const sessionStamp = () => activeSessionStampKey || loginStampKey(appState);

		if (facebookAccount.i_user)
			pushI_user(appState, facebookAccount.i_user);

		let isSendNotiErrorMessage = false;

		// Do NOT override the UA: session cookies are usually generated in a
		// desktop browser, and forcing the old Android Chrome UA from
		// config mismatches that fingerprint — FB accepts the login, then
		// kills the MQTT sync socket minutes later. Stock Sakura/fca uses
		// its own default UA here; keep that proven behaviour.
		const fcaOptions = { ...global.GoatBot.config.optionsFca };
		login({ appState }, fcaOptions, async function (error, api) {
			if (!isNaN(facebookAccount.intervalGetNewCookie) && facebookAccount.intervalGetNewCookie > 0)
				if (facebookAccount.email && facebookAccount.password) {
					spin?._stop();
					log.info("REFRESH COOKIE", getText('login', 'refreshCookieAfter', convertTime(facebookAccount.intervalGetNewCookie * 60 * 1000, true)));
					setTimeout(async function refreshCookie() {
						try {
							log.info("REFRESH COOKIE", getText('login', 'refreshCookie'));
							const appState = await getAppStateFromEmail(undefined, facebookAccount);
							if (facebookAccount.i_user)
								pushI_user(appState, facebookAccount.i_user);
							writeOwnAppState(appState, "cookie refresh");
							log.info("REFRESH COOKIE", getText('login', 'refreshCookieSuccess'));
							global.__aliyaStartBusy = false;
							return startBot(appState);
						}
						catch (err) {
							log.err("REFRESH COOKIE", getText('login', 'refreshCookieError'), err.message, err);
							setTimeout(refreshCookie, facebookAccount.intervalGetNewCookie * 60 * 1000);
						}
					}, facebookAccount.intervalGetNewCookie * 60 * 1000);
				}
				else {
					spin?._stop();
					log.warn("REFRESH COOKIE", getText('login', 'refreshCookieWarning'));
				}
			spin ? spin._stop() : null;

			// Handle error
			if (error) {
				log.err("LOGIN FACEBOOK", getText('login', 'loginError'), error);
				global.statusAccountBot = 'can\'t login';
				// Only a real checkpoint/suspension is allowed to switch accounts.
				if (isSuspendedSession(error)) {
					log.err("LOGIN FACEBOOK", "Facebook reported a checkpoint/suspension. Keeping the process alive and retrying the same account.");
					return scheduleRestrictedRetry("checkpoint/suspension");
				}
				if (isFacebookBlocked(error)) {
					// utils.parseAndCheckLogin already recorded the 1357001
					// block. Wait for that shared pause instead of trying again
					// in five minutes and extending the restriction.
					if (!blockGuard.isBlocked()) blockGuard.noteBlock("login");
					const wait = Math.max(5 * 60 * 1000, blockGuard.remainingMs());
					log.err(
						"LOGIN FACEBOOK",
						`Facebook temporarily blocked the login. Keeping the process alive and retrying the same account in ${blockGuard.describe(wait)}.`
					);
					loginRetryAttempt = 0;
					return scheduleLoginRetry("facebook blocked login", wait);
				}
				if (facebookAccount.email && facebookAccount.password) {
					global.__aliyaStartBusy = false;
					return startBot(true);
				}
				// A rejected cookie session must never leave a half-started
				// process that looks "online" but cannot reply to anything.
				// Try the last-known-good state once, in the same process (no
				// extra restart / second login), otherwise stop hammering
				// Facebook and wait for a freshly pasted state.
				if (!global.__aliyaLoginRecoveryTried) {
					global.__aliyaLoginRecoveryTried = true;
					try {
						// The durable copy survives a deploy that resets account.txt to
						// an older committed state. It is only used after the local
						// state was rejected, and never for a different Facebook account.
						const currentRaw = fs.readFileSync(dirAccount, "utf8");
						if (await remoteState.recoverLocal(dirAccount, currentRaw)) {
							latestChangeContentAccount = fs.statSync(dirAccount).mtimeMs;
							global.__aliyaStartBusy = false;
							log.warn("LOGIN FACEBOOK", "Restored the last session saved in MongoDB. Retrying in this process.");
							return startBot().catch(err => {
								log.err("LOGIN FACEBOOK", "Saved-session retry failed", err);
								scheduleLoginRetry("saved session retry failed", 300000);
							});
						}
					}
					catch (_e) { /* the session store is best effort */ }
					try {
						const backup = require("./stateBackup");
						const currentRaw = fs.readFileSync(dirAccount, "utf8");
						const backupRaw = fs.existsSync(backup.BACKUP) ? fs.readFileSync(backup.BACKUP, "utf8") : "";
						// Only restore the backup when it belongs to the SAME
						// Facebook account. Restoring another account's cookies
						// would silently rotate accounts, which is forbidden.
						const currentId = backup.userIdOf(currentRaw);
						const sameAccount = currentId && currentId === backup.userIdOf(backupRaw);
						if (backup.isValidState(backupRaw) && sameAccount) {
							writeFileSync(dirAccount, backupRaw);
							latestChangeContentAccount = fs.statSync(dirAccount).mtimeMs;
							global.__aliyaStartBusy = false;
							log.warn("LOGIN FACEBOOK", "Restored last-known-good FB state. Retrying in this process.");
							return startBot().catch(err => {
								log.err("LOGIN FACEBOOK", "Backup state retry failed", err);
								scheduleLoginRetry("backup retry failed", 300000);
							});
						}
					}
					catch (_e) { /* recovery is best effort */ }
					// Last resort: an operator-supplied FBSTATE/ACCOUNT_TXT env
					// value. The startup bootstrap deliberately refuses to replace
					// a structurally valid same-account account.txt (so a static
					// env cannot overwrite rotated cookies on every deploy), but
					// here Facebook has just rejected the local state, so applying
					// a DIFFERENT env state for the same account is safe and is the
					// only recovery path that does not require committing cookies
					// to git on every session refresh.
					try {
						const envState = process.env.ACCOUNT_TXT || process.env.FBSTATE || process.env.FB_APPSTATE;
						if (envState && !global.__aliyaEnvStateTried && stateBackup.isValidState(envState)) {
							const currentRaw = fs.readFileSync(dirAccount, "utf8");
							const currentId = stateBackup.userIdOf(currentRaw);
							const envId = stateBackup.userIdOf(envState);
							if (envId && currentId === envId && !sameAppState(envState, currentRaw)) {
								global.__aliyaEnvStateTried = true;
								writeFileSync(dirAccount, String(envState).trim());
								latestChangeContentAccount = fs.statSync(dirAccount).mtimeMs;
								global.__aliyaStartBusy = false;
								log.warn("LOGIN FACEBOOK", "Local state was rejected; applied the FBSTATE/ACCOUNT_TXT state from the host environment. Retrying in this process.");
								return startBot().catch(err => {
									log.err("LOGIN FACEBOOK", "Environment-state retry failed", err);
									scheduleLoginRetry("env state retry failed", 300000);
								});
							}
						}
					}
					catch (_e) { /* env recovery is best effort */ }
				}
				stateRejectedAttempts++;
				if (process.send) {
					try {
						process.send({ type: "ALL_ACCOUNTS_FAILED", reason: "state rejected" });
						global.__aliyaMarkedOffline = true;
					}
					catch (_e) { /* supervisor gone */ }
				}
				if (stateRejectedAttempts >= MAX_STATE_REJECTED_ATTEMPTS) {
					global.__aliyaStartBusy = false;
					global.statusAccountBot = "can't login";
					log.err("LOGIN FACEBOOK", "Saved FB state was rejected repeatedly. Automatic retries stopped so Facebook is not hammered; the process stays online. Paste a fresh state into account.txt to recover.");
					return;
				}
				log.err("LOGIN FACEBOOK", "Saved FB state is rejected by Facebook. Waiting for a fresh state; the bot stays online and checks again later.");
				return scheduleLoginRetry("state rejected", 30 * 60 * 1000);
			}

			global.GoatBot.fcaApi = api;
			global.__aliyaStartBusy = false;
			// A successful session clears the retry backoff for the next time
			// Facebook temporarily rejects a reconnect.
			loginRetryAttempt = 0;
			restrictedRetryAttempt = 0;
			stateRejectedAttempts = 0;
			global.__aliyaLoginRecoveryTried = false;
			global.__aliyaEnvStateTried = false;
			// Save even when account.txt already held these cookies, so a fresh
			// container always has a durable copy of the working session.
			try {
				const liveState = typeof api.getAppState === "function" ? api.getAppState() : null;
				// Awaited on purpose: this durable copy is the only thing that
				// survives a Render redeploy (account.txt resets to the committed
				// copy). Fire-and-forget lost the race against fast deploys.
				if (liveState && liveState.length) await remoteState.save(liveState).catch(() => { });
			}
			catch (_e) { /* the session store is best effort */ }
			// Commands call getThreadInfo on every use. Cache it for 5 minutes so
			// 250 users do not burn the account's GraphQL read quota and trigger
			// a temporary block.
			try {
				const originalGetThreadInfo = api.getThreadInfo.bind(api);
				const threadInfoCache = new Map();
				api.getThreadInfo = function (threadID, ...args) {
					const callback = typeof args[0] === "function" ? args[0] : null;
					const rest = callback ? args.slice(1) : args;
					const key = String(threadID);
					const hit = threadInfoCache.get(key);
					let promise;
					if (hit && Date.now() - hit.at < 5 * 60 * 1000)
						promise = Promise.resolve(hit.value);
					else
						promise = Promise.resolve(originalGetThreadInfo(threadID, ...rest)).then(value => {
							if (value) {
							threadInfoCache.set(key, { at: Date.now(), value });
							if (threadInfoCache.size > 300) threadInfoCache.delete(threadInfoCache.keys().next().value);
						}
							return value;
						});
					if (callback) {
						promise.then(value => callback(null, value), error => callback(error));
						return;
					}
					return promise;
				};
			}
			catch (_e) { /* the cache is best effort */ }
			// Outgoing messages go through the rate-limit gate (and the optional
			// typing indicator when it is enabled in config.json).
			require("../handler/typingSend.js").wrap(api);
			// fb-chat-api calls ws3.relogin() on ANY MQTT socket error. A full
			// Facebook login there is destructive: it reuses the same cookies,
			// Facebook rejects them ("deleted c_user/xs"), and the bot ends up
			// half-started and silent. Reconnect the LISTENER only, with the
			// same cookies. This is the main "bot silent after a few hours"
			// path: the socket dies, fca asks for relogin, nobody listens.
			api.ws3 = Object.assign({}, api.ws3 || {}, {
				relogin: () => {
					if (global.__aliyaListenerRestarting) return;
					log.warn("MQTT", "Facebook requested a relogin; reconnecting the listener only.");
					if (typeof global.__aliyaRestartListener === "function")
						global.__aliyaRestartListener("mqtt-relogin", false);
				}
			});
			global.GoatBot.botID = api.getCurrentUserID();
			log.info("LOGIN FACEBOOK", getText('login', 'loginSuccess'));
			let hasBanned = false;
			global.botID = api.getCurrentUserID();
			logColor("#f5ab00", createLine("BOT INFO"));
			log.info("NODE VERSION", process.version);
			log.info("PROJECT VERSION", currentVersion);
			log.info("BOT ID", `${global.botID} - ${await getName(global.botID)}`);
			log.info("PREFIX", global.GoatBot.config.prefix);
			log.info("LANGUAGE", global.GoatBot.config.language);
			log.info("BOT NICK NAME", global.GoatBot.config.nickNameBot || "GOAT BOT");
			// ———————————————————— GBAN ————————————————————— //
			// These are informational GitHub lookups. They must never decide
			// whether the bot process stays alive: a GitHub outage used to make
			// process.exit() run right after a successful Facebook login.
			let dataGban = {};
			try {
				const item = await axios.get(
					"https://raw.githubusercontent.com/Savage-Army/gban/refs/heads/main/gban.json",
					{ timeout: 15000 }
				);
				dataGban = item.data && typeof item.data === "object" ? item.data : {};

				const checkGban = id => {
					const record = dataGban[id];
					if (!record) return;
					if (!record.toDate) {
						log.err('GBAN', getText('login', 'gbanMessage', record.date, record.reason, record.date));
						hasBanned = true;
						return;
					}
					const until = new Date(record.date).getTime();
					if (!isNaN(until) && Date.now() < until) {
						log.err('GBAN', getText('login', 'gbanMessage', record.date, record.reason, record.date, record.toDate));
						hasBanned = true;
					}
				};

				checkGban(api.getCurrentUserID());
				for (const idad of global.GoatBot.config.adminBot)
					checkGban(idad);
			}
			catch (e) {
				log.err('GBAN', getText('login', 'checkGbanError'));
				dataGban = {};
			}
			// ———————————————— NOTIFICATIONS ———————————————— //
			let notification = "";
			try {
				const getNoti = await axios.get(
					"https://raw.githubusercontent.com/ntkhang03/Goat-Bot-V2-Gban/master/notification.txt",
					{ timeout: 15000 }
				);
				notification = getNoti.data || "";
			}
			catch (err) {
				log.warn("NOTIFICATION", "Notification feed unavailable; continuing without it.");
			}
			// Persist the cookies Facebook rotated during THIS successful login.
			// Sakura does the same after login. Without this, every restart
			// presents the old xs and Facebook eventually invalidates the
			// account. Periodic writes stay off - this is one write per login.
			if (global.intervalRefreshFbstate) clearInterval(global.intervalRefreshFbstate);
			try {
				const saved = writeOwnAppState(api.getAppState(), "post-login");
				log.info("REFRESH FBSTATE", saved
					? `Saved refreshed session to ${path.basename(dirAccount)}.`
					: "Session cookies unchanged; no write needed.");
			}
			catch (err) {
				log.warn("REFRESH FBSTATE", "Could not save refreshed session:", err.message || err);
			}
			if (hasBanned == true) {
				log.err('GBAN', getText('login', 'youAreBanned'));
				// Keep the process (and the uptime page) alive. The GBAN flag
				// already suppresses command handling below; exiting here only
				// created a restart loop that looked like the bot was offline.
			}
			// ——————————————————— LOAD DATA ——————————————————— //
			const { threadModel, userModel, dashBoardModel, globalModel, threadsData, usersData, dashBoardData, globalData, sequelize } = await require(process.env.NODE_ENV === 'development' ? "./loadData.dev.js" : "./loadData.js")(api, createLine);
			// ————————————————— CUSTOM SCRIPTS ————————————————— //
			await require("../custom.js")({ api, threadModel, userModel, dashBoardModel, globalModel, threadsData, usersData, dashBoardData, globalData, getText });
			// —————————————————— LOAD SCRIPTS —————————————————— //
			await require(process.env.NODE_ENV === 'development' ? "./loadScripts.dev.js" : "./loadScripts.js")(api, threadModel, userModel, dashBoardModel, globalModel, threadsData, usersData, dashBoardData, globalData, createLine);
			// Commands/events are loaded: a broken command is now a runtime problem,
			// never a missing-package startup crash.
			if (global.GoatBot) global.GoatBot.startupDone = true;
			// ———————————— CHECK AUTO LOAD SCRIPTS ———————————— //
			if (global.GoatBot.config.autoLoadScripts?.enable == true) {
				const ignoreCmds = global.GoatBot.config.autoLoadScripts.ignoreCmds?.replace(/[ ,]+/g, ' ').trim().split(' ') || [];
				const ignoreEvents = global.GoatBot.config.autoLoadScripts.ignoreEvents?.replace(/[ ,]+/g, ' ').trim().split(' ') || [];

				watch(`${process.cwd()}/scripts/cmds`, async (event, filename) => {
					if (filename.endsWith('.js')) {
						if (ignoreCmds.includes(filename) || filename.endsWith('.eg.js'))
							return;
						if ((event == 'change' || event == 'rename') && existsSync(`${process.cwd()}/scripts/cmds/${filename}`)) {
							try {
								const contentCommand = global.temp.contentScripts.cmds[filename] || "";
								const currentContent = readFileSync(`${process.cwd()}/scripts/cmds/${filename}`, 'utf-8');
								if (contentCommand == currentContent)
									return;
								global.temp.contentScripts.cmds[filename] = currentContent;
								filename = filename.replace('.js', '');

								const infoLoad = global.utils.loadScripts("cmds", filename, log, global.GoatBot.configCommands, api, threadModel, userModel, dashBoardModel, globalModel, threadsData, usersData, dashBoardData, globalData);
								if (infoLoad.status == "success")
									log.master("AUTO LOAD SCRIPTS", `Command ${filename}.js (${infoLoad.command.config.name}) has been reloaded`);
								else
									log.err("AUTO LOAD SCRIPTS", `Error when reload command ${filename}.js`, infoLoad.error);
							}
							catch (err) {
								log.err("AUTO LOAD SCRIPTS", `Error when reload command ${filename}.js`, err);
							}
						}
					}
				});

				watch(`${process.cwd()}/scripts/events`, async (event, filename) => {
					if (filename.endsWith('.js')) {
						if (ignoreEvents.includes(filename) || filename.endsWith('.eg.js'))
							return;
						if ((event == 'change' || event == 'rename') && existsSync(`${process.cwd()}/scripts/events/${filename}`)) {
							try {
								const contentEvent = global.temp.contentScripts.events[filename] || "";
								const currentContent = readFileSync(`${process.cwd()}/scripts/events/${filename}`, 'utf-8');
								if (contentEvent == currentContent)
									return;
								global.temp.contentScripts.events[filename] = currentContent;
								filename = filename.replace('.js', '');

								const infoLoad = global.utils.loadScripts("events", filename, log, global.GoatBot.configCommands, api, threadModel, userModel, dashBoardModel, globalModel, threadsData, usersData, dashBoardData, globalData);
								if (infoLoad.status == "success")
									log.master("AUTO LOAD SCRIPTS", `Event ${filename}.js (${infoLoad.command.config.name}) has been reloaded`);
								else
									log.err("AUTO LOAD SCRIPTS", `Error when reload event ${filename}.js`, infoLoad.error);
							}
							catch (err) {
								log.err("AUTO LOAD SCRIPTS", `Error when reload event ${filename}.js`, err);
							}
						}
					}
				});
			}
			// ——————————————————— DASHBOARD ——————————————————— //
			if (global.GoatBot.config.dashBoard?.enable == true && dashBoardIsRunning == false) {
				logColor('#f5ab00', createLine('DASHBOARD'));
				try {
					await require("../../dashboard/app.js")(api);
					log.info("DASHBOARD", getText('login', 'openDashboardSuccess'));
					dashBoardIsRunning = true;
				}
				catch (err) {
					log.err("DASHBOARD", getText('login', 'openDashboardError'), err);
				}
			}
			// ———————————————————— ADMIN BOT ———————————————————— //
			logColor('#f5ab00', character);
			let i = 0;
			const adminBot = global.GoatBot.config.adminBot
				.filter(item => !isNaN(item))
				.map(item => item = item.toString());
			for (const uid of adminBot) {
				try {
					const userName = await usersData.getName(uid);
					log.master("ADMINBOT", `[${++i}] ${uid} | ${userName}`);
				}
				catch (e) {
					log.master("ADMINBOT", `[${++i}] ${uid}`);
				}
			}
			log.master("NOTIFICATION", (notification || "").trim());
			log.master("SUCCESS", getText('login', 'runBot'));
			log.master("LOAD TIME", `${convertTime(Date.now() - global.GoatBot.startTime)}`);
			logColor("#f5ab00", createLine("COPYRIGHT"));
			// —————————————————— COPYRIGHT INFO —————————————————— //
			console.log(`\x1b[1m\x1b[33m${("COPYRIGHT:")}\x1b[0m\x1b[1m\x1b[37m \x1b[0m\x1b[1m\x1b[36m${("ALIYA OFFICIAL V4 | Made by 0xMr_King x ┃ Tanin Islam")}\x1b[0m`);
			logColor("#f5ab00", character);
			global.GoatBot.config.adminBot = adminBot;
			// Session protection: no cookie refresh loop, no profile API probe.
			// The listener reports its own socket death (error OR clean close) and
			// the bot reconnects it with the same cookies. An hourly listener-only
			// refresh is kept as a safety net for half-open sockets; it never
			// performs a second Facebook login.
			{
				const cfg = global.GoatBot.config;
				if (!cfg.restartListenMqtt) cfg.restartListenMqtt = {};
				// Do not tear down a healthy listener on a timer. Facebook
				// answers that reconnect with an MQTT reset, which looks like
				// a logout and was the source of the regular offline cycle.
				// A real dead socket is caught by the MQTT keepalive and by
				// the error/close handlers below, then reconnected with backoff.
				cfg.restartListenMqtt.enable = false;
				if (!(Number(cfg.restartListenMqtt.timeRestart) > 0))
					cfg.restartListenMqtt.timeRestart = 3600000;
				cfg.autoRefreshFbstate = false;
				cfg.fbstateRefreshMs = 0;
				if (cfg.database) cfg.database.autoSyncWhenStart = false;
				if (cfg.optionsFca) cfg.optionsFca.autoReconnect = false;
			}
			let lastMqttTrafficAt = Date.now();

			// ——————————————————————————————————————————————————— //
			const { restartListenMqtt } = global.GoatBot.config;
			let intervalCheckLiveCookieAndRelogin = false;
			// —————— REAL READY CHECK (READY is sent only after Facebook MQTT really answers) —————— //
			// A quiet MQTT stream is normal. The old 5-minute watchdog exited the
			// process whenever no callback arrived, which killed healthy bots.
			// Only a real checkpoint/suspension may switch accounts (handled below).
			let mqttReadyOnce = false;
			let listenerRetryAttempt = 0;
			// Restore refusals from the persistent guard so a process
			// restart (PM2/Render redeploy/Android kill) cannot reset
			// the backoff to 60s and hammer Facebook again.
			try {
				const prevGuard = readLoginGuard();
				if (prevGuard.listenerStampKey === sessionStamp() && Number.isFinite(prevGuard.listenerAttempt))
					listenerRetryAttempt = Math.max(0, Math.floor(prevGuard.listenerAttempt));
			} catch (_) {}
			function cancelListenerRetry() {
				if (global.__aliyaListenerRetryTimer) {
					clearTimeout(global.__aliyaListenerRetryTimer);
					global.__aliyaListenerRetryTimer = null;
				}
			}
			// Reconnect with backoff. Hammering the MQTT endpoint every 15s keeps
			// Facebook's rate limiter hot and the bot never recovers.
			function scheduleListenerRetry(reason, hard = false, baseMs = null) {
				if (global.__aliyaListenerRetryTimer) return;
				if (global.__aliyaSuppressListenerRetry) return;
				// A CONNACK "Server unavailable" / "Connection refused" is
				// Facebook refusing the session. Retrying it every few seconds
				// turns a temporary refusal into a real account block.
				let base = baseMs || (hard ? 120000 : 15000); // 2 min (refusal) / 15s (plain transport drop, fresh-seq recreation)
				// Server-unavailable means Facebook is refusing this session
				// (often a restriction). Even the first retry must wait
				// minutes — rapid CONNACK retries extend the refusal.
				if (reason === "server-unavailable") base = Math.max(base, 300000);
				// 1357001 also blocks the GraphQL call used to start MQTT.
				// Wait for the shared pause instead of reconnecting every 15m.
				if (reason === "facebook-blocked")
					base = Math.max(base, blockGuard.remainingMs(), 5 * 60 * 1000);
				// Any listener reconnect calls GraphQL. While a 1357001 pause is
				// active, never open a socket: our own retry would refresh the
				// block and turn a send restriction into hours of downtime.
				const blockedNow = blockGuard.isBlocked();
				if (blockedNow)
					base = Math.max(base, blockGuard.remainingMs());
				const cap = hard ? 6 * 60 * 60 * 1000 : 15 * 60 * 1000;
				// While a block is active the exponential backoff must not be
				// stacked on top of the pause: a 30 minute block became a 1 hour
				// retry (3599s) and the bot sat offline long after Facebook had
				// lifted it. Retry shortly after the pause ends; the timer
				// re-checks the block and defers again if it was extended.
				const delay = blockedNow
					? Math.min(blockGuard.remainingMs() + 90 * 1000, cap)
					: Math.min(base * Math.pow(2, listenerRetryAttempt), Math.max(cap, base));
				listenerRetryAttempt++;
				log.warn("LISTEN_MQTT", `Listener retry #${listenerRetryAttempt} in ${Math.round(delay / 1000)}s (${reason}).`);
				try { writeLoginGuard({ listenerAttempt: listenerRetryAttempt, listenerNextAt: Date.now() + delay, listenerStampKey: sessionStamp() }); } catch (_) {}
				global.__aliyaListenerRetryTimer = setTimeout(() => {
					global.__aliyaListenerRetryTimer = null;
					// Account state changed while waiting: never reconnect
					// the old session — the account watcher restarts the
					// process (exit 7) with the new state instead.
					try {
						const nowStamp = currentStateStampKey();
						if (nowStamp && nowStamp !== sessionStamp()) {
							log.warn("LISTEN_MQTT", "Account state changed on disk; this listener belongs to the old session.");
							// A genuine external paste normally restarts the process via
							// the account watcher. If that restart was not armed (e.g. the
							// watcher missed the event), arm it here instead of silently
							// leaving the bot offline forever.
							if (!accountReloginTimer && !global.__aliyaOutsideStatePending)
								scheduleAccountRelogin("Account state changed during listener retry");
							return;
						}
					} catch (_) {}
					// The pause may have been extended after this timer was set.
					// Re-check before touching Facebook again.
					if (blockGuard.isBlocked()) {
						log.warn(
							"LISTEN_MQTT",
							`Listener retry deferred; Facebook block ends in ${blockGuard.describe(blockGuard.remainingMs())}.`
						);
						return scheduleListenerRetry("facebook-blocked", true);
					}
					global.__aliyaListenerRestarting = true;
					// Drop the dead callback so a late socket event cannot start
					// a second listener after this one is created.
					const deadKey = Object.keys(callbackListenTime).pop();
					if (deadKey && callbackListenTime[deadKey])
						callbackListenTime[deadKey] = () => { };
					// Wait until the old MQTT socket has really closed before
					// opening the replacement. Starting both together makes
					// Facebook reset the new socket.
					let started = false;
					const startListener = () => {
						if (started) return;
						started = true;
						try {
							global.GoatBot.Listening = api.listenMqtt(createCallBackListen());
							log.master("LISTEN_MQTT", "Listener restart requested with the existing session");
						}
						catch (err) {
							log.err("LISTEN_MQTT", "Failed to restart listener", err);
							scheduleListenerRetry("restart failed");
						}
						finally {
							global.__aliyaListenerRestarting = false;
						}
					};
					try {
						if (typeof api.stopListening === "function")
							api.stopListening(startListener);
						else
							startListener();
					}
					catch (err) {
						log.err("LISTEN_MQTT", "Failed to stop the old listener", err);
						startListener();
					}
				}, delay);
				if (typeof global.__aliyaListenerRetryTimer.unref === "function")
					global.__aliyaListenerRetryTimer.unref();
			}
			global.__aliyaRestartListener = scheduleListenerRetry;
			function markMqttReady() {
				cancelListenerRetry();
				blockGuard.noteListenerSuccess();
				// A reconnect after a block must clear the offline page. The
				// outgoing pause stays until a real send succeeds; a connect is
				// not proof that /messaging/send/ is unblocked again.
				if (global.__aliyaMarkedOffline) {
					global.__aliyaMarkedOffline = false;
					if (process.send) { try { process.send({ type: "READY" }); } catch (e) { /* no supervisor */ } }
				}
				if (mqttReadyOnce) return;
				mqttReadyOnce = true;
				log.info("MQTT", "Facebook listener is connected. Bot can receive messages.");
				if (process.send) { try { process.send({ type: "READY" }); } catch (e) { /* no supervisor */ } }
			}
			// Only REAL traffic (not a bare "ready" event) may clear the backoff.
			// A connect-then-drop loop used to reset the timer and hammer Facebook.
			function markMqttTraffic() {
				lastMqttTrafficAt = Date.now();
				if (global.__aliyaReadyResetTimer) clearTimeout(global.__aliyaReadyResetTimer);
				global.__aliyaReadyResetTimer = setTimeout(() => {
					global.__aliyaReadyResetTimer = null;
					listenerRetryAttempt = 0;
					try { writeLoginGuard({ listenerAttempt: 0, listenerNextAt: 0 }); } catch (_) {}
				}, 60000);
				if (typeof global.__aliyaReadyResetTimer.unref === "function")
					global.__aliyaReadyResetTimer.unref();
			}
			function markMqttDown() {
				// Temporary listener drops must NOT restart or rotate the bot.
				// Facebook reconnects on its own in most cases.
				log.warn("MQTT", "Listener temporarily down; waiting for Facebook to recover.");
			}
			// —————————————————— CALLBACK LISTEN —————————————————— //
			async function callBackListen(error, event) {
				if (error) {
					// Sending is restricted, the socket is fine. Keep receiving and
					// pause outgoing messages instead of killing the listener.
					if (isSendBlock(error)) {
						const pause = nextSendBlockPauseMs();
						global.__aliyaSendBlockedUntil = Math.max(Number(global.__aliyaSendBlockedUntil || 0), Date.now() + pause);
						global.statusAccountBot = 'good';
						log.warn("MQTT", `Facebook blocked sending (1357001). Listener stays online; outgoing messages paused ${Math.round(pause / 60000)} min.`);
						return;
					}
					// A hard Facebook block must stop the reconnect loop for a
					// while, but it must not kill the bot process.
					if (isFacebookBlocked(error)) {
						if (!blockGuard.isBlocked()) blockGuard.noteBlock("listener");
						const wait = Math.max(5 * 60 * 1000, blockGuard.remainingMs());
						log.err(
							"LOGIN FACEBOOK",
							`Facebook temporarily blocked the listener. Keeping the process alive and retrying the same session in ${blockGuard.describe(wait)}.`
						);
						global.statusAccountBot = 'can\'t login';
						// Suppress outgoing messages during the wait as well: 1357001
						// usually means "blocked from sending", not "session dead".
						global.__aliyaSendBlockedUntil = Math.max(Number(global.__aliyaSendBlockedUntil || 0), blockGuard.blockedUntil());
						// The listener is really down for this window, so the public
						// health page must say offline instead of online.
						if (process.send) {
							try { process.send({ type: "ALL_ACCOUNTS_FAILED", reason: "listener blocked" }); global.__aliyaMarkedOffline = true; } catch (_e) { /* supervisor gone */ }
						}
						cancelListenerRetry();
						listenerRetryAttempt = 0;
						return scheduleListenerRetry("facebook-blocked", true, wait);
					}
					// Checkpoint/suspension means the session is dead, but the
					// process stays alive so a fresh state can recover it.
					if (isSuspendedSession(error)) {
						log.err("LOGIN FACEBOOK", "Facebook account reported checkpoint/suspension. Keeping the process alive and retrying later.");
						global.statusAccountBot = 'can\'t login';
						cancelListenerRetry();
						return scheduleRestrictedRetry("checkpoint/suspension (listener)");
					}
					global.responseUptimeCurrent = responseUptimeError;
					if (error != "Connection closed." && error != "Connection closed by user.") markMqttDown();
					// Every MQTT/socket failure is a transport problem, not proof
					// that the account is dead. Retry the listener with the SAME
					// cookies; only a real checkpoint/suspension switches accounts.
					const listenErrorText = errorTextOf(error);
					const isTransientListenError =
						// A stop_listen callback is always a dead/refused socket, never a
						// checkpoint. Without this, a CONNACK refusal emitted as
						// "Connection refused: undefined" fell into the fatal branch and
						// no retry was ever scheduled (bot stayed offline until restart).
						(error && error.type == "stop_listen") ||
						error.error == "Not logged in" ||
						error.error == "Not logged in." ||
						error.error == "Connection refused: Server unavailable" ||
						/blocked login|server unavailable|connection refused|connection closed|closed unexpectedly|temporar|timeout|timed out|ECONN|ETIMEDOUT|socket hang up| MQTT/i.test(listenErrorText);
					if (isTransientListenError) {
						const authLost = /not logged in/i.test(listenErrorText);
						if (authLost)
							log.err("NOT LOGGEG IN", getText('login', 'notLoggedIn'), error);
						else
							log.warn("MQTT", "Connection dropped; retrying listener with the existing session.");
						global.responseUptimeCurrent = responseUptimeError;
						global.statusAccountBot = authLost ? 'can\'t login' : 'reconnecting';
						// The listener is down right now. Tell the supervisor so
						// /health stops saying "online" until MQTT really returns.
						// markMqttReady() sends READY again after the reconnect.
						if (process.send) {
							try { process.send({ type: "ALL_ACCOUNTS_FAILED", reason: "listener reconnecting" }); global.__aliyaMarkedOffline = true; } catch (_e) { /* supervisor gone */ }
						}
						if (!isSendNotiErrorMessage && authLost) {
							await handlerWhenListenHasError({ api, threadModel, userModel, dashBoardModel, globalModel, threadsData, usersData, dashBoardData, globalData, error });
							isSendNotiErrorMessage = true;
						}

						if (global.GoatBot.config.autoRestartWhenListenMqttError)
							process.exit(2);
						else {
							// Neutralize the old callback so a late socket event from
							// the dead listener cannot start a second retry loop.
							const keyListen = Object.keys(callbackListenTime).pop();
							if (callbackListenTime[keyListen])
								callbackListenTime[keyListen] = () => { };
							const serverRefused = /server unavailable|connection refused/i.test(listenErrorText);
							scheduleListenerRetry(
								serverRefused ? "server-unavailable" : (authLost ? "auth" : "transport"),
								serverRefused
							);
						}
						return;
					}
					else if (error == "Connection closed." || error == "Connection closed by user.") /* by stopListening; */ {
						return;
					}
					else if (error && error.type == "parse_error") {
						// One malformed delta; the listener itself is still alive.
						// Notify/log only - reconnecting here would needlessly
						// cycle a healthy socket.
						try { await handlerWhenListenHasError({ api, threadModel, userModel, dashBoardModel, globalModel, threadsData, usersData, dashBoardData, globalData, error }); } catch (_e) { /* notification is best effort */ }
						return log.err("LISTEN_MQTT", getText('login', 'callBackError'), error);
					}
					else {
						// Failsafe: an unrecognised listener error must never strand
						// the bot offline with no retry (the original 5.1.8 bug was
						// exactly this branch). Checkpoint/block/send-block are all
						// handled above, so anything reaching here is treated as a
						// transport failure and retried with the long persisted
						// backoff. The owner notification stays best effort.
						try { await handlerWhenListenHasError({ api, threadModel, userModel, dashBoardModel, globalModel, threadsData, usersData, dashBoardData, globalData, error }); } catch (_e) { /* notification is best effort */ }
						log.err("LISTEN_MQTT", getText('login', 'callBackError'), error);
						global.statusAccountBot = 'reconnecting';
						if (process.send) {
							try { process.send({ type: "ALL_ACCOUNTS_FAILED", reason: "listener reconnecting" }); global.__aliyaMarkedOffline = true; } catch (_e) { /* supervisor gone */ }
						}
						const keyListen = Object.keys(callbackListenTime).pop();
						if (callbackListenTime[keyListen])
							callbackListenTime[keyListen] = () => { };
						return scheduleListenerRetry("unknown-listener-error", true);
					}
				}
				global.responseUptimeCurrent = responseUptimeSuccess;
				global.statusAccountBot = 'good';
				markMqttReady();
				if (event && event.type == "ready") return;
				markMqttTraffic();
				const configLog = global.GoatBot.config.logEvents;
				if (isSendNotiErrorMessage == true)
					isSendNotiErrorMessage = false;

				// "whiteListMode": {
				// 	"enable": false,
				// 	"whiteListIds": [],
				// 	"notes": "if you enable this feature, only the ids in the whiteListIds list can use the bot"
				// },
				// "whiteListModeThread": {
				// 	"enable": false,
				// 	"whiteListThreadIds": [],
				// 	"notes": "if you enable this feature, only the thread in the whiteListThreadIds list can use the bot",
				// 	"how_it_work": "if you enable both whiteListMode and whiteListModeThread, the system will check if the user is in whiteListIds, then check if the thread is in whiteListThreadIds, if one of the conditions is true, the user can use the bot"
				// },

				// "if you enable both whiteListMode and whiteListModeThread, the system will check if the user is in whiteListIds, then check if the thread is in whiteListThreadIds, if one of the conditions is true, the user can use the bot"
				// const whitelistMode = config.whiteListMode?.enable === true;
				// const whitelistModeThread = config.whiteListModeThread?.enable === true;
				// const isWhitelistedSender = config.whiteListMode?.whiteListIds.includes(event.senderID);
				// const isWhitelistedThread = config.whiteListModeThread?.whiteListThreadIds.includes(event.threadID);

				// if (
				// 	(whitelistMode && whitelistModeThread && !isWhitelistedSender && !isWhitelistedThread) ||
				// 	(whitelistMode && !isWhitelistedSender) ||
				// 	(whitelistModeThread && !isWhitelistedThread)
				// ) {
				// 	return;
				// }

				if (
					global.GoatBot.config.whiteListMode?.enable == true
					&& global.GoatBot.config.whiteListModeThread?.enable == true
					// admin
					&& !global.GoatBot.config.adminBot.includes(event.senderID)
				) {
					if (
						!global.GoatBot.config.whiteListMode.whiteListIds.includes(event.senderID)
						&& !global.GoatBot.config.whiteListModeThread.whiteListThreadIds.includes(event.threadID)
						// admin
						&& !global.GoatBot.config.adminBot.includes(event.senderID)
					)
						return;
				}
				else if (
					global.GoatBot.config.whiteListMode?.enable == true
					&& !global.GoatBot.config.whiteListMode.whiteListIds.includes(event.senderID)
					// admin
					&& !global.GoatBot.config.adminBot.includes(event.senderID)
				)
					return;
				else if (
					global.GoatBot.config.whiteListModeThread?.enable == true
					&& !global.GoatBot.config.whiteListModeThread.whiteListThreadIds.includes(event.threadID)
					// admin
					&& !global.GoatBot.config.adminBot.includes(event.senderID)
				)
					return;

				// check if listenMqtt loop
				// A duplicate messageID means another listener already handled it.
				// Skip it here; otherwise the command runs once and the duplicate
				// only produces the global "wait N seconds" spam-guard reply.
				if (isDuplicateMessage(event)) {
					Object.keys(callbackListenTime).slice(0, -1).forEach(key => {
						callbackListenTime[key] = () => { };
					});
					return;
				}

				if (configLog.disableAll === false && configLog[event.type] !== false) {
					// hide participantIDs (it is array too long)
					const participantIDs_ = [...event.participantIDs || []];
					if (event.participantIDs)
						event.participantIDs = 'Array(' + event.participantIDs.length + ')';

					console.log(colors.green((event.type || "").toUpperCase() + ":"), jsonStringifyColor(event, null, 2));

					if (event.participantIDs)
						event.participantIDs = participantIDs_;
				}

				if ((event.senderID && dataGban[event.senderID] || event.userID && dataGban[event.userID])) {
					if (event.body && event.threadID) {
						const prefix = getPrefix(event.threadID);
						if (event.body.startsWith(prefix))
							return Promise.resolve(api.sendMessage(getText('login', 'userBanned'), event.threadID)).catch(() => { });
						return;
					}
					else
						return;
				}

				const handlerAction = require("../handler/handlerAction.js")(api, threadModel, userModel, dashBoardModel, globalModel, usersData, threadsData, dashBoardData, globalData);

				if (hasBanned === false)
					handlerAction(event).catch(err => log.err("HANDLER", "Event handling failed", err && (err.message || err)));
				else
					return log.err('GBAN', getText('login', 'youAreBanned'));
			}
			// ————————————————— CREATE CALLBACK ————————————————— //
			function createCallBackListen(key) {
				key = randomString(10) + (key || Date.now());
				callbackListenTime[key] = callBackListen;
				return function (error, event) {
					callbackListenTime[key](error, event);
				};
			}
			// ———————————————————— START BOT ———————————————————— //
			await stopListening();
			try { if (typeof api.setOptions == "function") api.setOptions({ emitReady: true }); } catch (e) { /* ignore */ }
			global.GoatBot.callBackListen = callBackListen;
			// Honor a persisted listener backoff across restarts: if the
			// last boot ended in repeated server-unavailable refusals and
			// the next attempt is still scheduled in the future, wait for
			// it instead of poking Facebook again right away.
			let deferredListener = false;
			try {
				const g = readLoginGuard();
				const remaining = Number(g.listenerNextAt || 0) - Date.now();
				if (g.listenerStampKey === sessionStamp() && Number(g.listenerAttempt) >= 3 && remaining > 60000) {
					log.warn("LISTEN_MQTT", `Listener restart deferred; previous refusal backoff ends in ${Math.round(remaining / 60000)} min (persisted across restart).`);
					const restoredBase = Math.max(300000, Math.round(remaining / Math.pow(2, listenerRetryAttempt)));
					scheduleListenerRetry("server-unavailable", true, restoredBase);
					deferredListener = true;
				}
			} catch (_) {}
			if (!deferredListener)
				global.GoatBot.Listening = api.listenMqtt(createCallBackListen());
			// No startup timer here. A slow/quiet MQTT connect must never kill a
			// healthy bot; the handle-uptime supervisor already watches the process.
			// ——————————————————— UPTIME ——————————————————— //
			if (global.GoatBot.config.serverUptime.enable == true && !global.GoatBot.config.dashBoard?.enable && !global.serverUptimeRunning) {
				const http = require('http');
				const express = require('express');
				const app = express();
				const server = http.createServer(app);
				const { data: html } = await axios.get("https://raw.githubusercontent.com/ntkhang03/resources-goat-bot/master/homepage/home.html");
				const PORT = global.GoatBot.config.dashBoard?.port || (!isNaN(global.GoatBot.config.serverUptime.port) && global.GoatBot.config.serverUptime.port) || 3001;
				app.get('/', (req, res) => res.send(html));
				app.get('/uptime', global.responseUptimeCurrent);
				let nameUpTime;
				try {
					nameUpTime = `https://${process.env.REPL_OWNER ?
						`${process.env.REPL_SLUG}.${process.env.REPL_OWNER}.repl.co` :
						process.env.API_SERVER_EXTERNAL == "https://api.glitch.com" ?
							`${process.env.PROJECT_DOMAIN}.glitch.me` :
							`localhost:${PORT}`}`;
					nameUpTime.includes('localhost') && (nameUpTime = nameUpTime.replace('https', 'http'));
					await server.listen(PORT);
					log.info("UPTIME", getText('login', 'openServerUptimeSuccess', nameUpTime));
					if (global.GoatBot.config.serverUptime.socket?.enable == true)
						require('./socketIO.js')(server);
					global.serverUptimeRunning = true;
				}
				catch (err) {
					log.err("UPTIME", getText('login', 'openServerUptimeError'), err);
				}
			}


			// ———————————————————— RESTART LISTEN ———————————————————— //
			if (restartListenMqtt.enable == true) {
				if (restartListenMqtt.logNoti == true) {
					log.info("LISTEN_MQTT", getText('login', 'restartListenMessage', convertTime(restartListenMqtt.timeRestart, true)));
					log.info("BOT_STARTED", getText('login', 'startBotSuccess'));

					logColor("#f5ab00", character);
				}
				const restartDelay = Math.min(5000, Math.max(500, Number(restartListenMqtt.delayAfterStopListening) || 2000));
				const restart = setInterval(async function () {
					if (restartListenMqtt.enable == false) {
						clearInterval(restart);
						return log.warn("LISTEN_MQTT", getText('login', 'stopRestartListenMessage'));
					}
					// A controlled refresh also calls GraphQL. While Facebook has
					// the account in a 1357001 block, leave the live listener alone
					// instead of turning a send block into a full offline period.
					if (blockGuard.isBlocked()) {
						return log.warn(
							"LISTEN_MQTT",
							`Listener refresh skipped; Facebook block ends in ${blockGuard.describe(blockGuard.remainingMs())}.`
						);
					}
					try {
						// A pending error retry would open a second listener right
						// after this controlled restart. Cancel it first.
						cancelListenerRetry();
						listenerRetryAttempt = 0;
						global.__aliyaListenerRestarting = true;
						await stopListening();
						await sleep(restartDelay);
						global.GoatBot.Listening = api.listenMqtt(createCallBackListen());
						log.info("LISTEN_MQTT", "Listener refreshed with the saved session (same account).");
					}
					catch (e) {
						log.err("LISTEN_MQTT", getText('login', 'restartListenMessageError'), e);
						scheduleListenerRetry("keepalive restart failed");
					}
					finally {
						global.__aliyaListenerRestarting = false;
					}
				}, restartListenMqtt.timeRestart);
				global.intervalRestartListenMqtt = restart;
			}
			require('../autoUptime.js');
		});
	})(appState);

	// Always watch account.txt for an externally pasted state (e.g. a new
	// account after the old bot ID was suspended). This must not depend on
	// autoReloginWhenChangeAccount, which is off in the deployed config.
	// Registered once only: a new state now exits with code 7 so the supervisor
	// creates a fresh process instead of stacking a second session here.
	if (!global.__aliyaAccountWatcher) {
		global.__aliyaAccountWatcher = true;
		setTimeout(function () {
			try {
				watch(dirAccount, async (type) => {
					// Editors and git deployments can replace the file via
					// rename instead of firing a plain change event.
					if (type !== 'change' && type !== 'rename') return;
					try {
						const currentMtime = fs.statSync(dirAccount).mtimeMs;
						// Ignore the bot's own write window and unchanged mtime.
						if (currentMtime === latestChangeContentAccount ||
							changeFbStateByCode || Date.now() < selfWriteUntil) return;

						const currentRaw = fs.readFileSync(dirAccount, "utf8");
						// A deploy/sync can rewrite the same cookies with a new
						// mtime. That is not a new account - do not relogin.
						if (currentRaw === lastWrittenStateRaw ||
							sameAppState(lastWrittenStateRaw, currentRaw)) {
							lastWrittenStateRaw = currentRaw;
							latestChangeContentAccount = currentMtime;
							return;
						}

						lastWrittenStateRaw = currentRaw;
						latestChangeContentAccount = currentMtime;
						log.warn("LOGIN FACEBOOK", "New account.txt state detected. Switching to the new state.");
						scheduleAccountRelogin("New FB state detected");
					}
					catch (err) {
						log.err("LOGIN FACEBOOK", "Could not read account.txt change", err);
					}
				});
			}
			catch (err) {
				log.err("LOGIN FACEBOOK", "Could not watch account.txt", err);
			}
		}, 3000);
	}
}

global.GoatBot.reLoginBot = startBot;
startBot();
