// Durable copy of the rotated Facebook session.
//
// Render/Railway/Replit containers have an ephemeral disk: account.txt is
// reset to the (older) committed copy on every deploy or restart, while the
// cookies Facebook actually rotated are lost. The bot then presents a stale
// xs, Facebook rejects it, and every retry looks like a fresh login - the
// usual path from "bot keeps going offline" to a checkpoint/restriction.
//
// When MongoDB is configured, the state written after a successful login is
// also stored there and restored after a rejected local state. This module is
// strictly best effort: any database problem must leave the existing local
// login flow untouched.
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const COLLECTION = "aliya_session";
const DOC_ID = "fbstate";
const CONNECT_TIMEOUT_MS = 8000;
const ALLOWED_KEYS = ["c_user", "xs", "datr", "fr", "sb", "i_user"];

let connectPromise = null;
let warned = false;

function warnOnce(message) {
        if (warned) return;
        warned = true;
        console.warn(message);
}

function readConfig() {
        try {
                return JSON.parse(fs.readFileSync(path.join(ROOT, "config.json"), "utf8"));
        }
        catch (_e) {
                return {};
        }
}

function mongoUri() {
        const explicit = process.env.MONGODB_URI || process.env.MONGODB_URL;
        if (explicit) return String(explicit).trim();
        const database = readConfig().database || {};
        if (database.type && database.type !== "mongodb") return "";
        return typeof database.uriMongodb === "string" ? database.uriMongodb.trim() : "";
}

function cleanState(state) {
        if (!Array.isArray(state)) return [];
        return state
                .filter(item => item && item.key && item.value !== undefined && ALLOWED_KEYS.includes(item.key))
                .map(item => ({ key: item.key, value: String(item.value) }));
}

function userIdOf(state) {
        if (!Array.isArray(state)) return "";
        const hit = state.find(item => item && item.key === "c_user");
        return hit && hit.value != null ? String(hit.value) : "";
}

function cookiesOf(state) {
        const map = new Map();
        for (const item of Array.isArray(state) ? state : []) {
                if (item && item.key != null) map.set(String(item.key), String(item.value == null ? "" : item.value));
        }
        return map;
}

function sameCookies(a, b) {
        // Compare only the session cookies. The local file can hold 15
        // browser cookies while the saved copy holds just the 6 session
        // ones; comparing map sizes made every state look "different" and
        // triggered pointless restores of the identical xs.
        const ca = cookiesOf(a);
        const cb = cookiesOf(b);
        return ALLOWED_KEYS.every(k => (ca.get(k) || "") === (cb.get(k) || ""));
}

// The xs cookie carries an expiry stamp that grows on each rotation. Only a
// genuinely newer saved session may replace the local one; otherwise a fresh
// appState pasted before a restart would be overwritten by an older copy.
function xsStamp(state) {
        const hit = (Array.isArray(state) ? state : []).find(item => item && item.key === "xs");
        if (!hit || hit.value == null) return 0;
        let value = String(hit.value);
        try { value = decodeURIComponent(value); } catch (_e) { /* keep raw */ }
        const numbers = value.match(/\d{9,}/g);
        return numbers ? Math.max(...numbers.map(Number)) : 0;
}

function withTimeout(promise, ms) {
        return Promise.race([
                promise,
                new Promise((_, reject) => setTimeout(() => reject(new Error("MongoDB session store timed out")), ms).unref?.())
        ]);
}

async function collection() {
        const uri = mongoUri();
        if (!uri) return null;
        const mongoose = require("mongoose");
        if (mongoose.connection.readyState !== 1) {
                if (!connectPromise) {
                        connectPromise = mongoose.connect(uri, {
                                serverSelectionTimeoutMS: CONNECT_TIMEOUT_MS,
                                connectTimeoutMS: CONNECT_TIMEOUT_MS,
                                maxPoolSize: 2
                        }).catch(err => {
                                connectPromise = null;
                                throw err;
                        });
                }
                await withTimeout(connectPromise, CONNECT_TIMEOUT_MS + 2000);
        }
        return mongoose.connection.db.collection(COLLECTION);
}

async function load() {
        try {
                const col = await collection();
                if (!col) return null;
                const doc = await withTimeout(col.findOne({ _id: DOC_ID }), CONNECT_TIMEOUT_MS);
                const state = cleanState(doc && doc.state);
                if (!state.length) return null;
                return { state, savedAt: doc.savedAt || null };
        }
        catch (err) {
                warnOnce("[SESSION_STORE] Could not read the saved session: " + (err && err.message ? err.message : err));
                return null;
        }
}

async function save(state) {
        const clean = cleanState(state);
        if (!clean.length) return false;
        try {
                const col = await collection();
                if (!col) return false;
                await withTimeout(col.updateOne(
                        { _id: DOC_ID },
                        { $set: { state: clean, cUser: userIdOf(clean), savedAt: new Date() } },
                        { upsert: true }
                ), CONNECT_TIMEOUT_MS);
                return true;
        }
        catch (err) {
                // Saving is an optimisation; never break the login because of it.
                warnOnce("[SESSION_STORE] Could not save the session: " + (err && err.message ? err.message : err));
                return false;
        }
}

/**
 * Replace a rejected local state with the last session the bot saved.
 * Returns true only when a different state for the SAME account was written.
 * A different c_user is never applied: the bot must not switch accounts.
 */
async function recoverLocal(accountFile, localRaw) {
        const remote = await load();
        if (!remote) return false;
        let localState = [];
        try { localState = JSON.parse(localRaw || "[]"); } catch (_e) { localState = []; }
        const localId = userIdOf(localState);
        const remoteId = userIdOf(remote.state);
        if (localId && remoteId && localId !== remoteId) {
                console.warn("[SESSION_STORE] Saved session belongs to another account; ignoring it.");
                return false;
        }
        if (sameCookies(localState, remote.state)) return false;
        // Never replace a state written AFTER the saved copy. That is either
        // a fresh paste by the owner or a deploy checkout, and pulling the
        // older session back is exactly what kept a dead login alive (and the
        // account restricted). Recover only when the local file is older than
        // the saved session.
        let localMtime = 0;
        try { localMtime = fs.statSync(accountFile).mtimeMs; } catch (_e) { localMtime = 0; }
        const savedAt = remote.savedAt ? new Date(remote.savedAt).getTime() : 0;
        if (savedAt && localMtime > savedAt + 60000) {
                console.warn("[SESSION_STORE] Local state is newer than the saved session; keeping the local state.");
                return false;
        }
        // NOTE: no xs-stamp comparison here. This runs only AFTER Facebook
        // has just rejected the local state, so the local copy is dead by
        // definition. The stamp heuristic (largest number inside xs) is not
        // a recency measure — a browser-exported xs can carry a farther
        // expiry than the rotated one Facebook issued at login — and it
        // reliably blocked every restore on Render ("Local session is newer
        // than the saved copy") while the bot sat offline. Any different
        // saved state for the same account is worth one try.
        console.warn("[SESSION_STORE] Local state was rejected; restoring the last saved session from MongoDB.");
        void xsStamp;
        fs.writeFileSync(accountFile, JSON.stringify(remote.state, null, 2));
        try { require("./stateBackup").save(remote.state); } catch (_e) { /* backup is best effort */ }
        return true;
}

module.exports = {
        load,
        save,
        recoverLocal,
        userIdOf,
        sameCookies,
        mongoUri
};
