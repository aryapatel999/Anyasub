// Keeps a last-known-good copy of account.txt so a corrupted, emptied or
// deploy-reset state file never forces the owner to paste a fresh FB state.
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const FILE = process.env.FBSTATE_FILE || path.join(ROOT, "account.txt");
const BACKUP = process.env.FBSTATE_BACKUP_FILE || path.join(ROOT, "account.backup.txt");

function parseState(raw) {
  try {
    const state = JSON.parse(String(raw || "").trim());
    return Array.isArray(state) ? state : null;
  } catch (_) {
    return null;
  }
}

function isValidState(raw) {
  const state = parseState(raw);
  return !!state && state.some(item => item && item.key && item.value !== undefined);
}

function userIdOf(raw) {
  const state = parseState(raw);
  if (!state) return "";
  const hit = state.find(item => item && item.key === "c_user");
  return hit && hit.value != null ? String(hit.value) : "";
}

function save(state) {
  try {
    const clean = (Array.isArray(state) ? state : []).filter(item => item && item.key && item.value !== undefined);
    if (!clean.length) return false;
    fs.writeFileSync(BACKUP, JSON.stringify(clean, null, 2));
    return true;
  } catch (_) {
    return false;
  }
}

function saveFromFile() {
  try {
    if (!fs.existsSync(FILE)) return false;
    return save(JSON.parse(fs.readFileSync(FILE, "utf8")));
  } catch (_) {
    return false;
  }
}

function restoreIfNeeded() {
  try {
    if (fs.existsSync(FILE) && isValidState(fs.readFileSync(FILE, "utf8"))) return false;
    if (!fs.existsSync(BACKUP)) return false;
    const backup = fs.readFileSync(BACKUP, "utf8");
    if (!isValidState(backup)) return false;
    fs.writeFileSync(FILE, backup);
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Make account.txt the newest usable state before login.
 *
 * A git pull/deploy can replace account.txt with an old committed copy while
 * the bot's rotated cookies live in account.backup.txt. Restoring the newer
 * backup (only when it is the SAME Facebook account) means a restart does not
 * require the owner to paste the state again.
 */
function prepare() {
  const restored = restoreIfNeeded();

  try {
    if (!fs.existsSync(FILE) || !fs.existsSync(BACKUP)) return restored;
    const currentRaw = fs.readFileSync(FILE, "utf8");
    const backupRaw = fs.readFileSync(BACKUP, "utf8");
    if (currentRaw === backupRaw) return restored;
    if (!isValidState(currentRaw) || !isValidState(backupRaw)) return restored;

    // Never switch to a different Facebook account automatically.
    const currentId = userIdOf(currentRaw);
    const backupId = userIdOf(backupRaw);
    if (!currentId || currentId !== backupId) return restored;

    const currentTime = fs.statSync(FILE).mtimeMs;
    const backupTime = fs.statSync(BACKUP).mtimeMs;
    if (backupTime > currentTime + 2000) {
      fs.writeFileSync(FILE, backupRaw);
      return true;
    }
  } catch (_) { /* best effort */ }

  return restored;
}

/**
 * Cloud bootstrap: apply ACCOUNT_TXT/FBSTATE only when the file has no usable
 * state or when it points at a DIFFERENT account. An env var must never
 * overwrite the rotated cookies of the same account on every restart - that
 * was a direct cause of "paste a fresh FB state again and again".
 */
function bootstrapFromEnv(envRaw) {
  try {
    if (!isValidState(envRaw)) return false;
    const currentRaw = fs.existsSync(FILE) ? fs.readFileSync(FILE, "utf8") : "";
    const currentId = userIdOf(currentRaw);
    const envId = userIdOf(envRaw);

    // The file is the live state: the bot rewrites it after every login and
    // the dashboard writes it when the owner pastes a new one. A static env
    // var is only a bootstrap value, so it must not overwrite a valid state
    // for the same account on every restart/deploy (that replaced freshly
    // rotated cookies with an old copy and forced a new login each time).
    if (isValidState(currentRaw) && currentId && currentId === envId) return false;
    fs.writeFileSync(FILE, String(envRaw).trim());
    return true;
  } catch (_) {
    return false;
  }
}

module.exports = {
  save,
  saveFromFile,
  restoreIfNeeded,
  prepare,
  bootstrapFromEnv,
  FILE,
  BACKUP,
  isValidState,
  userIdOf
};
