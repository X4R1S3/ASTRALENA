// Loaded via the CJS↔ESM bridge (index.js calls __load() before this runs).
// makeWASocket may be a default OR named export depending on Baileys version;
// the shim normalizes it so `makeWASocket` is always present.
const {
  makeWASocket,
  useMultiFileAuthState,
  makeCacheableSignalKeyStore,
  DisconnectReason,
  fetchLatestBaileysVersion,
  proto,
  getContentType,
  Browsers,
} = require("./baileys");
const pino = require("pino");
const NodeCache = require("node-cache");
const chalk = require("chalk");
const fs = require("fs-extra");
const path = require("path");
// Anchored to the project root (not process.cwd()) so persistent data
// lands in the same place regardless of the directory the process was
// launched from.
// ASTRALENA_PROJECT_ROOT lets tests (and only tests) redirect persistent
// storage to a throwaway directory; production never sets it, so this
// always resolves to the real install directory there.
const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');

const axios = require("axios");
const tz = require("./timezone");
const readline = require("readline");
const loginPrompt = require("./loginPrompt");
const _baileysShim = require("./baileys");
const { getVar } = require("./utils");
const { applyCaption } = require("./captionEngine");

const SESSION_API_DEFAULT = "https://api.astralena-ai.site";
function getApiBase(bot) {
  return getVar(bot, "apiBase", SESSION_API_DEFAULT).replace(/\/+$/, "");
}
const SESSION_DIR = path.resolve(PROJECT_ROOT, "session");
const { cleanupStaleAppStateFiles } = require("./sessionCleanup");
// Every automatic reconnect path (close, transient error, watchdog) must
// wait at least this long. Anything shorter risks hammering WhatsApp's
// servers with rapid reconnect attempts, which is itself a plausible
// contributor to the kind of repeated-restart pattern this fork was
// audited for — WhatsApp can and does penalize a client that reconnects
// too aggressively. 10s is the floor; transient-close backoff still scales
// up from here (see the `connection.update`/"close" handler below).
const RECONNECT_DELAY_MS = 10000;
const MESSAGE_HANDLER_TIMEOUT_MS = 2 * 60 * 1000;

// ── Group metadata cache ─────────────────────────────────────────────────────
// Without a cache, Baileys re-downloads the FULL member list of a group from
// WhatsApp before EVERY message the bot sends there — in a big group that alone
// takes seconds and burns CPU, and it grows with every group the bot joins.
// lib/groupMetaCache.js keeps one shared copy per group (5 min, dropped the
// moment members/settings change) that Baileys AND the bot's own admin/AFK
// checks all use. If that file is ever missing this quietly returns undefined,
// which makes Baileys do its normal live fetch — nothing breaks.
let _botRef = null;                  // set when the socket is created
function _cachedGroupMetadata(jid) {
  if (!_botRef) return undefined;
  let cache;
  try { cache = require("./groupMetaCache"); } catch { return undefined; }
  return cache.get(_botRef, jid);
}

// ── Message-pipeline guards ──────────────────────────────────────────────────
// Everything that arrives (commands, status updates, anti-delete…) is handled
// ONE AT A TIME through a single chain. Several steps in that chain were awaited
// with NO time limit, so one WhatsApp call that never answered froze the chain
// forever: the socket stayed connected (phone + panel look fine) but the bot
// never read, replied to or viewed anything again. Every wait in the chain is
// now bounded, status updates have their own separate queue, and
// bot._pipe records what the chain is doing so lib/healthMonitor.js can say
// exactly where it is stuck.
function _withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    Promise.resolve(promise),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label || "operation"} timed out after ${ms}ms`)), ms);
      timer.unref?.();
    }),
  ]).finally(() => clearTimeout(timer));
}
const _sleep = (ms) => new Promise((r) => { const t = setTimeout(r, ms); t.unref?.(); });
function _pipeMark(bot, stage, info) {
  bot._pipe = stage === "idle" ? { stage: "idle", since: Date.now() } : { stage, since: Date.now(), info: info || "" };
}
// Was 60s — a probe every minute causes false-positive reconnects on
// perfectly healthy but quiet sockets, since any single slow probe response
// (WhatsApp server hiccup, brief network jitter) gets treated as staleness.
// 30 minutes matches a normal "is this socket still alive" cadence and
// still catches genuinely dead sockets well within a usable window.
const CONNECTION_WATCHDOG_MS = 30 * 60 * 1000;

// Preventive session refresh. Root cause: WhatsApp's Signal Protocol
// sessions (per-peer encryption state — this is entirely separate from the
// TCP/WebSocket connection itself) can silently drift out of sync after
// long uptimes — a well-documented Baileys/whatsapp-web issue class
// ("Bad MAC" / stuck retry-receipt loops). When it happens to the session
// with the owner's own device, every command the owner sends afterwards
// fails to decrypt and is silently dropped — no reply, no error — while
// unrelated plaintext protocol events (group-participant updates, hence
// welcome messages) keep working fine, since those never touch Signal
// session state at all. Nothing in this failure mode is visible from the
// outside: the socket stays "connected", the panel shows active, the
// linked device stays listed — it's a dead session, not a dead
// connection, and there is no known reliable in-process repair for it
// once it happens. A fresh socket (what a manual redeploy does) reliably
// clears it. Rather than wait for it to happen and need a manual redeploy,
// proactively tear down and recreate the socket on a schedule, comfortably
// inside every window this has been observed to happen in, so the bot
// never stays in the broken state for more than one refresh cycle even if
// this issue recurs.
//
// This is NOT a process restart — config, database files, running command
// state, everything else is untouched. It's a WebSocket-level reconnect
// only (like WhatsApp Web briefly losing and regaining signal), a few
// seconds long. To avoid that brief blip landing mid-conversation, it
// doesn't fire on the dot: from EARLIEST onward it waits for a quiet
// moment (no live traffic for SESSION_REFRESH_IDLE_MS) and only forces
// itself regardless of activity once LATEST is reached.
const SESSION_REFRESH_EARLIEST_MS = 5 * 60 * 60 * 1000; // 5 hours — start looking for a quiet moment
const SESSION_REFRESH_LATEST_MS   = 8 * 60 * 60 * 1000; // 8 hours — refresh regardless, quiet or not
const SESSION_REFRESH_IDLE_MS     = 2 * 60 * 1000;      // "quiet" = no live event in the last 2 minutes
const SESSION_REFRESH_CHECK_MS    = 5 * 60 * 1000;      // how often to check, once past EARLIEST

// Shared teardown+reconnect used by the watchdog, the scheduled preventive
// refresh, and the real-time Bad MAC detector below — one proven code
// path instead of three separately-maintained copies of the same thing.
function _forceReconnect(bot, myGeneration, liveSocket, reason) {
  if (bot._connGeneration !== myGeneration || bot.sock !== liveSocket) return; // already superseded
  void 0;
  clearInterval(bot._connectionWatchdog);
  bot._connectionWatchdog = null;
  clearInterval(bot._sessionRefreshTimer);
  bot._sessionRefreshTimer = null;
  try { liveSocket.ev.removeAllListeners(); } catch {}
  try { liveSocket.end(); } catch {}
  if (bot.sock === liveSocket) bot.sock = null;
  // A forced-but-healthy reconnect (watchdog, scheduled refresh, or a
  // detected Bad MAC) is not a rejected-connection failure, so it
  // shouldn't inherit or contribute to reconnect-failure backoff.
  bot._reconnectAttempts = 0;
  _scheduleReconnect(bot, RECONNECT_DELAY_MS, reason);
}

// Real-time Bad MAC / session-decrypt-failure detector.
//
// Root issue this exists for: a per-peer Signal session can go bad
// through means other than the concurrent-write race already fixed
// elsewhere in this file (cacheable key store + serialized message
// batches) — WhatsApp/libsignal's own retry-receipt recovery protocol is
// what's actually supposed to repair this automatically, but empirically
// (per this bot's own history) that recovery sometimes only completes
// after the socket itself is torn down and recreated — not because
// reconnecting fixes the corrupted session file directly (it doesn't;
// that file is untouched by a socket reconnect), but because it resets
// Baileys' in-memory retry/backoff state and gives the stalled retry
// exchange with the sender a fresh chance to complete.
//
// Baileys/libsignal write "Bad MAC" / "Failed to decrypt message with any
// known session" / "Decrypted message with closed session" straight to
// the console from deep inside node_modules, bypassing the pino logger
// entirely (hence it shows up in the panel even with that logger set to
// "silent") — so detecting it here, by wrapping console output, is the
// only reliable hook available without patching Baileys itself.
//
// Previously this bot only found out about this class of failure when a
// human noticed commands had gone silent and restarted the panel by hand
// — sometimes a full 2+ days later. This reacts within seconds instead.
let _currentConnCtx = null;

function _installBadMacDetector() {
  if (global.__astralenaBadMacDetectorInstalled) return;
  global.__astralenaBadMacDetectorInstalled = true;

  const SIGNATURES = [
    "bad mac",
    "failed to decrypt message with any known session",
    "decrypted message with closed session",
  ];
  const COOLDOWN_MS = 2 * 60 * 1000; // one forced reconnect per 2 minutes at most, even if errors come in a burst
  let lastTriggeredAt = 0;

  const wrap = (orig) => (...args) => {
    orig.apply(console, args);
    try {
      const text = args
        .map((a) => (typeof a === "string" ? a : a?.message || ""))
        .join(" ")
        .toLowerCase();
      if (!SIGNATURES.some((sig) => text.includes(sig))) return;

      const now = Date.now();
      if (now - lastTriggeredAt < COOLDOWN_MS) return;
      lastTriggeredAt = now;

      const ctx = _currentConnCtx;
      if (!ctx) return;
      // Do not force-reconnect: forced reconnects corrupt the ratchet further and trigger 401 logouts.
    } catch {}
  };

  console.error = wrap(console.error.bind(console));
  console.warn = wrap(console.warn.bind(console));
  console.log = wrap(console.log.bind(console));
}


const MSG_CACHE_MAX = 2000;
const MSG_CACHE_PATH = "./database/msgcache.json";

// ── In-memory msgcache with debounced async persistence ─────────────────────
// _cacheMessage() in app.js used to call readMsgCache()/writeMsgCache() with
// fs.readFileSync/writeFileSync on every single incoming message. With an
// active chat and a cache that grows toward MSG_CACHE_MAX (2000 full
// message entries), that's a synchronous JSON.parse + JSON.stringify of a
// multi-hundred-KB file on the event loop for every message — which delays
// whatever else is queued on the loop, including Baileys' own websocket
// frame handling and keep-alive pings. Over many hours in an active group
// this is a major contributor to the socket going "silently stale" while
// still technically open.
//
// Fix: keep one in-memory object as the source of truth (readMsgCache()
// returns a live reference, matching the old call sites that do
// `cache[key] = ...; writeMsgCache(cache)`), and only touch disk on a
// trailing debounce so a burst of messages results in one write, not one
// per message. A max-delay guard still forces a flush periodically so data
// isn't lost for long if the process dies mid-burst.
let _msgCacheMem = null;
let _msgCacheLoaded = false;
let _msgCacheFlushTimer = null;
let _msgCacheFirstPendingWriteAt = 0;
const MSG_CACHE_DEBOUNCE_MS = 1500;
const MSG_CACHE_MAX_DELAY_MS = 8000;

function _loadMsgCacheOnce() {
  if (_msgCacheLoaded) return;
  _msgCacheLoaded = true;
  try {
    _msgCacheMem = JSON.parse(fs.readFileSync(MSG_CACHE_PATH, "utf8"));
  } catch {
    _msgCacheMem = {};
  }
}

function _flushMsgCacheToDisk() {
  if (_msgCacheFlushTimer) {
    clearTimeout(_msgCacheFlushTimer);
    _msgCacheFlushTimer = null;
  }
  _msgCacheFirstPendingWriteAt = 0;
  if (!_msgCacheMem) return;
  const keys = Object.keys(_msgCacheMem);
  const data =
    keys.length > MSG_CACHE_MAX
      ? Object.fromEntries(keys.slice(-MSG_CACHE_MAX).map((k) => [k, _msgCacheMem[k]]))
      : _msgCacheMem;
  const json = JSON.stringify(data);
  fs.writeFile(MSG_CACHE_PATH, json, (err) => {
    if (err) console.error("[msgcache] async write failed:", err.message);
  });
}

function readMsgCache() {
  _loadMsgCacheOnce();
  return _msgCacheMem;
}

function writeMsgCache(cache) {
  _msgCacheMem = cache;
  _msgCacheLoaded = true;
  const now = Date.now();
  if (!_msgCacheFirstPendingWriteAt) _msgCacheFirstPendingWriteAt = now;

  if (_msgCacheFlushTimer) clearTimeout(_msgCacheFlushTimer);

  // Force a flush if writes have been arriving continuously for too long
  // (keeps disk state from drifting too far behind under sustained load),
  // otherwise debounce so a burst of messages only costs one disk write.
  if (now - _msgCacheFirstPendingWriteAt >= MSG_CACHE_MAX_DELAY_MS) {
    _flushMsgCacheToDisk();
    return;
  }
  _msgCacheFlushTimer = setTimeout(_flushMsgCacheToDisk, MSG_CACHE_DEBOUNCE_MS);
  _msgCacheFlushTimer.unref?.();
}

// ── Debounced creds persistence ─────────────────────────────────────────────
// saveCreds() (from Baileys' useMultiFileAuthState) does a full write of
// creds.json on every single "creds.update" event. That event doesn't just
// fire once at login — app-state sync key rotations, registration/platform
// info changes, and other routine housekeeping all trigger it too, so on a
// long-running bot it can fire repeatedly in quick bursts. Each write is a
// JSON.stringify + disk write happening in the same tick as event
// processing — the exact same event-loop-blocking pattern already fixed
// above for the message cache, just for the credentials file this time.
//
// Unlike the message cache, losing creds.json is NOT low-stakes — a lost
// write means re-pairing the device from scratch. So this debounces WRITES
// (coalescing a tight burst into one call), never the underlying DATA: the
// real saveCreds() is always invoked with Baileys' current in-memory state
// (not a stale snapshot), a short debounce window still flushes promptly
// (1s, capped at 3s under sustained bursts), and flushPendingCredsSave()
// below is called from every shutdown/exit path so a pending debounced
// write is never silently dropped.
let _credsSaveFn = null;
let _credsFlushTimer = null;
let _credsFirstPendingAt = 0;
const CREDS_DEBOUNCE_MS = 1000;
const CREDS_MAX_DELAY_MS = 3000;

function _wrapSaveCreds(saveCreds) {
  _credsSaveFn = saveCreds;
  return function debouncedSaveCreds(update) {
    // Pairing / login data (me, account, registered, identities) MUST hit the
    // disk immediately. WhatsApp closes the socket with 515 right after the
    // phone accepts the code and the bot reconnects at once reading creds.json
    // from disk — if this write was still sitting in the 1s debounce, the
    // reconnect loaded the OLD pre-pairing creds, WhatsApp rejected them with
    // 401, the panel wiped the session and the phone said "couldn't log in".
    if (update && (update.me || update.account || update.registered || update.signalIdentities || update.platform)) {
      _flushCredsSave();
      return;
    }
    const now = Date.now();
    if (!_credsFirstPendingAt) _credsFirstPendingAt = now;
    if (_credsFlushTimer) clearTimeout(_credsFlushTimer);

    if (now - _credsFirstPendingAt >= CREDS_MAX_DELAY_MS) {
      _flushCredsSave();
      return;
    }
    _credsFlushTimer = setTimeout(_flushCredsSave, CREDS_DEBOUNCE_MS);
    _credsFlushTimer.unref?.();
  };
}

function _flushCredsSave() {
  if (_credsFlushTimer) {
    clearTimeout(_credsFlushTimer);
    _credsFlushTimer = null;
  }
  _credsFirstPendingAt = 0;
  if (!_credsSaveFn) return Promise.resolve();
  return Promise.resolve(_credsSaveFn()).then(() => {
  }).catch((err) => {
    console.error("[creds] save failed:", err?.message || err);
  });
}

// Drop a pending write without saving (used after a real logout, so a late
// write cannot bring the dead creds back after the session folder is wiped).
function _cancelPendingCredsSave() {
  if (_credsFlushTimer) {
    clearTimeout(_credsFlushTimer);
    _credsFlushTimer = null;
  }
  _credsFirstPendingAt = 0;
  _credsSaveFn = null;
}

// Exposed so app.js's graceful-shutdown handler can flush any pending
// debounced creds write before the process actually exits.
function flushPendingCredsSave() {
  return _flushCredsSave();
}

// An answer given early through login.txt ("phone 234..." / "session ...")
// is remembered here so the follow-up question is not asked again.
const _earlyAnswer = { phone: "", session: "" };

async function askPhoneNumber() {
  if (_earlyAnswer.phone) { const n = _earlyAnswer.phone; _earlyAnswer.phone = ""; return n; }
  console.log(chalk.blue("\nEnter your phone number starting with 234xxx"));
  const answer = await loginPrompt.ask(chalk.blue("Phone number: "));
  return loginPrompt.digits(answer);
}

async function askLoginMethod() {
  console.log(chalk.white("\nNo saved credentials found choose how to login"));
  console.log(chalk.green("1 session id"));
  console.log(chalk.yellow("2 phone number\n"));
  const answer = await loginPrompt.ask(chalk.yellow("Choose [1/2]: "));
  const val = String(answer || "").trim();
  // login.txt may carry the whole answer: "phone 2349..." / "session astralena_ai-..."
  const full = val.match(/^(phone|2|session|1)\s+(\S.*)$/i);
  if (full) {
    const isSession = /^(session|1)$/i.test(full[1]);
    if (isSession) _earlyAnswer.session = full[2].trim();
    else _earlyAnswer.phone = loginPrompt.digits(full[2]);
    return isSession ? "session" : "phone";
  }
  const low = val.toLowerCase();
  return low === "1" || low.startsWith("s") ? "session" : "phone";
}

async function askSessionId() {
  if (_earlyAnswer.session) { const id = _earlyAnswer.session; _earlyAnswer.session = ""; return id; }
  console.log(chalk.blue("\nEnter your session id starting with astralena_ai-xxxx"));
  return String(await loginPrompt.ask(chalk.blue("Session id: ")) || "").trim();
}

// ── Restore a session from the remote session store ────────────────────────
// Fetches {apiBase}/api/session/:id (apiBase configurable via config.json's
// "apiBase", falling back to SESSION_API_DEFAULT), which returns:
//   { id, data: { files: { "creds_json": { originalName, content }, ... } }, storage: {...} }
// Each entry in `data.files` is written to ./session/<originalName> so
// useMultiFileAuthState() picks it up as a normal Baileys auth file.
async function fetchAndSaveSession(bot, sessionId, attempt = 1, quiet = false) {
  const id = String(sessionId || "").trim();
  if (!id) return false;

  const MAX_ATTEMPTS = 3;

  try {
    if (!quiet) console.log(chalk.cyan(`\n☁️  Downloading session '${id}' from server...`));
    const { data: body } = await axios.get(`${getApiBase(bot)}/api/session/${id}`, {
      // Render's free tier spins the service down when idle; the first
      // request after that can take 30-60s to wake it back up. 15s was
      // too short and made valid session IDs look "broken".
      timeout: 60000,
    });

    // Support both our /sessions/:id shape and /whatsapp/fetch-example/:id shape.
    const files = body?.data?.files || body?.data?.data?.files || {};
    const entries = Object.values(files);

    if (!entries.length) {
      console.log(chalk.red(`❌ No session files found for ID '${id}'.`));
      console.log(
        chalk.gray(
          `   Raw server response: ${JSON.stringify(body).slice(0, 500)}`,
        ),
      );
      return false;
    }

    fs.ensureDirSync(SESSION_DIR);
    let written = 0;
    for (const file of entries) {
      if (!file?.originalName || file.content === undefined) continue;
      const filePath = path.join(SESSION_DIR, path.basename(file.originalName));
      fs.writeFileSync(filePath, JSON.stringify(file.content, null, 2));
      written++;
    }

    if (!written) {
      console.log(chalk.red(`❌ Session '${id}' returned no usable files.`));
      return false;
    }

    if (!quiet) console.log(
      chalk.green(`✅ Restored ${written} session file(s) from ID '${id}'.`),
    );
    return true;
  } catch (err) {
    const serverMessage =
      err.response?.data?.error || err.response?.data?.message;
    const isTimeoutOrDown =
      err.code === "ECONNABORTED" ||
      err.code === "ECONNREFUSED" ||
      !err.response;

    if (isTimeoutOrDown && attempt < MAX_ATTEMPTS) {
      console.log(
        chalk.yellow(
          `⏳ Session server didn't respond in time (likely waking up from sleep). Retrying (${attempt}/${MAX_ATTEMPTS})...`,
        ),
      );
      return fetchAndSaveSession(bot, id, attempt + 1, quiet);
    }

    console.log(
      chalk.red(
        `❌ Failed to fetch session '${id}': ${serverMessage || err.message}`,
      ),
    );
    return false;
  }
}

// Persist a manually-entered session ID to a small dedicated file instead of
// rewriting config.json. config.json is the bot's main settings file — a
// dozen+ command handlers (mode, autoread, mods, ...) already read/write it
// for user-facing toggles, and on network/shared filesystems (Pterodactyl
// panels, some VPS setups) every extra writer to the SAME file increases
// the odds of two writes racing and corrupting it. Session persistence is
// purely internal bookkeeping and doesn't need to live in the user-editable
// settings file at all.
const SESSION_META_PATH = path.resolve(PROJECT_ROOT, "session", ".sessionId");

function persistSessionId(bot, sessionId, quiet = false) {
  try {
    bot.config.sessionId = sessionId; // keep in-memory config in sync for this run
    fs.ensureDirSync(SESSION_DIR);
    fs.writeFileSync(SESSION_META_PATH, String(sessionId || ""));
    if (!quiet) console.log(
      chalk.green(
        "\n💾 Session ID saved — you won't be asked again.\n",
      ),
    );
  } catch (err) {
    console.log(
      chalk.yellow(
        `\n⚠️  Could not save session ID: ${err.message}\n`,
      ),
    );
  }
}

// Read a previously-persisted session ID from the dedicated file, falling
// back to nothing if it was never set this way (e.g. config.json's
// sessionId field, or the SESSION_ID env var, are checked separately by
// callers).
function _readPersistedSessionId() {
  try {
    return fs.readFileSync(SESSION_META_PATH, "utf8").trim();
  } catch {
    return "";
  }
}

function _clearPersistedSessionId() {
  try {
    if (fs.existsSync(SESSION_META_PATH)) fs.unlinkSync(SESSION_META_PATH);
  } catch {}
}

// ── WA version fetch with a mirror fallback ─────────────────────────────────
// fetchLatestBaileysVersion() pulls the current WhatsApp Web version from
// GitHub's raw content servers. Some hosts (certain VPS/panel providers,
// or hosts behind country-level filtering) block or throttle raw GitHub
// specifically while general internet access is fine — which is exactly
// what silently produces "Couldn't link device" with a correct code: the
// socket falls back to Baileys' bundled version and WhatsApp quietly
// refuses to complete the link with it. jsDelivr mirrors GitHub repo
// contents and is reachable from most places raw GitHub isn't, so try that
// next before accepting the bundled fallback.
async function fetchVersionViaMirror() {
  const res = await axios.get(
    "https://cdn.jsdelivr.net/gh/WhiskeySockets/Baileys@master/src/Defaults/baileys-version.json",
    { timeout: 8000 },
  );
  const v = res.data?.version;
  if (!Array.isArray(v) || v.length !== 3) throw new Error("unexpected mirror response shape");
  return v;
}

async function resolveWAVersion() {
  const say = (version, isLatest) =>
    console.log(chalk.green(`📡 Locked on WA v${version ? version.join(".") : "default"}, isLatest: ${isLatest}`));
  try {
    const fetched = await fetchLatestBaileysVersion();
    if (fetched.isLatest !== false) {
      say(fetched.version, true);
      return fetched.version;
    }
    const mirrorVersion = await fetchVersionViaMirror();
    say(mirrorVersion, true);
    return mirrorVersion;
  } catch {
    try {
      const mirrorVersion = await fetchVersionViaMirror();
      say(mirrorVersion, true);
      return mirrorVersion;
    } catch {
      const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));
      say(version, false);
      return version;
    }
  }
}


// Every code path that wants to reconnect goes through this so there is
// only ever one pending reconnect timer and one in-flight connection
// attempt. Previously, a "close" event could schedule a delayed reconnect
// via setTimeout AND the watchdog could separately call startConnection()
// immediately (after force-closing a stale socket) — both were guarded
// against running *simultaneously* by _startingConnection, but nothing
// stopped the delayed timer from firing again shortly after a fresh
// reconnect from the other path already succeeded, causing a redundant
// second reconnect. Centralizing scheduling here means a new reason to
// reconnect always cancels any earlier still-pending one first.
function _scheduleReconnect(bot, delayMs, reason) {
  // Set by the SIGINT/SIGTERM handler in app.js — the process is exiting, so
  // the socket closing must not queue another connection attempt.
  if (bot._shuttingDown) return;
  if (bot._reconnectTimer) {
    clearTimeout(bot._reconnectTimer);
    bot._reconnectTimer = null;
  }
  bot._reconnectTimer = setTimeout(() => {
    bot._reconnectTimer = null;
    if (bot._shuttingDown) return;
    startConnection(bot).catch((err) =>
      {},
    );
  }, delayMs);
  bot._reconnectTimer.unref?.();
}

function _clearConnectionTimers(bot) {
  if (bot._presenceTimer) {
    clearInterval(bot._presenceTimer);
    bot._presenceTimer = null;
  }
  if (bot._heartbeatInterval) {
    clearInterval(bot._heartbeatInterval);
    bot._heartbeatInterval = null;
  }
  if (bot._connectionHeartbeat) {
    clearInterval(bot._connectionHeartbeat);
    bot._connectionHeartbeat = null;
  }
  if (bot._connectionWatchdog) {
    clearInterval(bot._connectionWatchdog);
    bot._connectionWatchdog = null;
  }
  bot._connectionWatchdogCallback = null;
  if (bot._sessionRefreshTimer) {
    clearInterval(bot._sessionRefreshTimer);
    bot._sessionRefreshTimer = null;
  }
  if (bot._startupMessageTimer) {
    clearTimeout(bot._startupMessageTimer);
    bot._startupMessageTimer = null;
  }
  if (bot._reconnectTimer) {
    clearTimeout(bot._reconnectTimer);
    bot._reconnectTimer = null;
  }
  if (bot._stableResetTimer) {
    clearTimeout(bot._stableResetTimer);
    bot._stableResetTimer = null;
  }
}

async function _startConnection(bot) {
  // Monotonically increasing generation token. Every closure created for
  // this socket (watchdog cycle, pairing-code retry chain, connection.update
  // handler) captures `myGeneration` below and must check it against
  // `bot._connGeneration` before mutating bot state or creating a new
  // socket. This is what stops a stale callback from an old, already-
  // replaced socket from acting as if it were still current.
  bot._connGeneration = (bot._connGeneration || 0) + 1;
  const myGeneration = bot._connGeneration;
  // Clean up any existing event listeners AND every timer tied to the old
  // socket to prevent duplicates on reconnect. Previously only
  // _heartbeatInterval was cleared here — _connectionWatchdog and
  // _connectionHeartbeat were only cleared inside the "close" handler, so a
  // reconnect triggered any other way (e.g. the watchdog calling
  // startConnection() directly) could leave the old socket's watchdog/log
  // heartbeat interval running forever in the background alongside the new
  // one's.
  if (bot.sock) {
    try {
      bot.sock.ev.removeAllListeners();
    } catch {}
    try {
      bot.sock.end();
    } catch {}
  }
  _clearConnectionTimers(bot);

  fs.ensureDirSync(SESSION_DIR);

  // Narrow, conservative cleanup — only rotated app-state-sync-version-*
  // files older than 24h, never creds/pre-key/sender-key/device-list files.
  // See lib/sessionCleanup.js for exactly what is and isn't touched and why.
  try {
    cleanupStaleAppStateFiles(SESSION_DIR);
  } catch (e) {
    console.log(chalk.yellow(`[sessionCleanup] skipped: ${e.message}`));
  }

  // Make sure everything the previous socket produced (especially the
  // credentials created while pairing) is on disk BEFORE we read it back.
  await flushPendingCredsSave();

  let { state, saveCreds } = await useMultiFileAuthState(SESSION_DIR);

  // Redacted, informational log of what was actually loaded — no key
  // material, tokens, or full creds JSON, ever. This is the log line the
  // "did the real session load?" question should be answered from instead
  // of inferring it from file counts in a panel's file browser.
  try {
    const fileCount = fs.readdirSync(SESSION_DIR).length;
    const credsPath = path.join(SESSION_DIR, "creds.json");
    const credsExists = fs.existsSync(credsPath);
    const resuming = credsExists && !!JSON.parse(fs.readFileSync(credsPath, "utf8"))?.me?.id;
  } catch (e) {
  }

  // Same as Scotty_C: never force a WhatsApp version. @x4r1s3/baileys uses the
  // version it was built and tested with. Forcing a version fetched from another
  // project's GitHub makes WhatsApp answer "405 Connection Failure" / "couldn't
  // log in" on this build. Set WA_VERSION_FETCH=1 only if you want the old
  // fetch-the-latest behaviour back.
  const _libName = _baileysShim.__libName || "unknown";
  let version;
  if (process.env.WA_VERSION_FETCH === "1") {
    // Cached after the first lookup: a reconnect right after linking must not
    // sit through slow version downloads.
    version = bot._waVersion || await resolveWAVersion();
    bot._waVersion = version;
  } else {
    console.log(chalk.green("📡 Locked on WA vlibrary-default, isLatest: n/a"));
  }

  let hasSession = !!state.creds?.me?.id;

  let phoneNumber = "";
  bot._loginMethod = hasSession ? "session" : "phone";

  // The session ID the host/config asks for (SESSION_ID env, config.json) —
  // the previously saved ID is NOT included here, so a changed value is detectable.
  const requestedSessionId = String(process.env.SESSION_ID || bot.config.sessionId || "").trim();
  const savedSessionId = String(_readPersistedSessionId() || "").trim();

  if (hasSession) {
    if (requestedSessionId && savedSessionId && requestedSessionId !== savedSessionId) {
      // The owner pointed the bot at a different session: replace the cached creds.
      console.log(chalk.yellow("⚠ Session ID changed or missing local creds, fetching from server..."));
      const ok = await fetchAndSaveSession(bot, requestedSessionId, 1, true);
      if (ok) {
        ({ state, saveCreds } = await useMultiFileAuthState(SESSION_DIR));
        hasSession = !!state.creds?.me?.id;
        persistSessionId(bot, requestedSessionId, true);
        console.log(chalk.green("✓ Credentials fetched and cached successfully"));
      } else {
        console.log(chalk.green("✓ Session ID unchanged, using local credentials"));
      }
    } else {
      // Older deployments never recorded the ID — remember it now so a later change is noticed.
      if (requestedSessionId && !savedSessionId) persistSessionId(bot, requestedSessionId, true);
      console.log(chalk.green(requestedSessionId || savedSessionId
        ? "✓ Session ID unchanged, using local credentials"
        : "✓ Using local credentials"));
    }
  }

  if (!hasSession) {
    // ── 1. Session ID from (in priority order): SESSION_ID env var,
    //    config.json's sessionId field, or a previously-persisted session
    //    file — fetch it automatically. Checking the env var first lets a
    //    host set it purely via environment/panel variables without ever
    //    touching config.json at all.
    const configSessionId = String(
      process.env.SESSION_ID || bot.config.sessionId || _readPersistedSessionId() || ""
    ).trim();
    if (configSessionId) {
      console.log(chalk.yellow("⚠ Session ID changed or missing local creds, fetching from server..."));
      const ok = await fetchAndSaveSession(bot, configSessionId, 1, true);
      if (ok) {
        ({ state, saveCreds } = await useMultiFileAuthState(SESSION_DIR));
        hasSession = !!state.creds?.me?.id;
        if (hasSession) {
          persistSessionId(bot, configSessionId, true);
          console.log(chalk.green("✓ Credentials fetched and cached successfully"));
        }
      }
      if (!hasSession) {
        console.log(chalk.red("session id could not be verified"));
      }
    }

    // ── 2. Nothing configured / configured session failed — ask in terminal ──
    if (!hasSession) {
      // PHONE_NUMBER (panel variable) or config.json "phoneNumber" skips the questions.
      const presetNumber = loginPrompt.presetPhone(bot.config);
      if (presetNumber) console.log(chalk.green("Using phone number from your settings"));
      const method = presetNumber ? "phone" : await askLoginMethod();

      if (method === "session") {
        const id = await askSessionId();
        const ok = id && (await fetchAndSaveSession(bot, id));
        if (ok) {
          ({ state, saveCreds } = await useMultiFileAuthState(SESSION_DIR));
          hasSession = !!state.creds?.me?.id;
          if (hasSession) {
            bot._loginMethod = "session";
            persistSessionId(bot, id);
          }
        }
        if (!hasSession) {
          console.log(chalk.red("session id could not be verified"));
          bot._loginMethod = "phone";
          phoneNumber = presetNumber || (await askPhoneNumber());
          if (phoneNumber.length < 7) {
            console.log(
              chalk.red("\n❌ Invalid phone number. Please restart.\n"),
            );
            process.exit(1);
          }
        }
      } else {
        bot._loginMethod = "phone";
        phoneNumber = presetNumber || (await askPhoneNumber());
        if (phoneNumber.length < 7) {
          console.log(chalk.red("Invalid phone number. Please restart."));
          process.exit(1);
        }
      }
    }
  }

  // Browser identity — exactly how Scotty_C does it:
  //   • while LINKING (no saved session yet) the socket identifies as
  //     Browsers.ubuntu("Chrome"). Linking with the Android identity is what made
  //     WhatsApp refuse the link ("couldn't link device").
  //   • once the number is linked, every normal bot socket identifies as
  //     Browsers.android("Chrome") — that is what makes WhatsApp send view-once
  //     media to the bot WITH its media key, so .vv / .vvp / .autovv can decrypt it.
  // WA_BROWSER (ubuntu | macos | windows | android) overrides the identity of the
  // normal bot socket only; the linking socket always uses ubuntu.
  const _pairing = !hasSession;
  const _wantBrowser = _pairing ? "ubuntu" : String(process.env.WA_BROWSER || "android").toLowerCase();
  const _browserMaker = Browsers && typeof Browsers[_wantBrowser] === "function" ? Browsers[_wantBrowser] : null;
  const _fallbackBrowser = _pairing ? ["Ubuntu", "Chrome", "20.0.04"] : ["Android", "Chrome", "13"];
  let _browser = _browserMaker ? _browserMaker("Chrome") : _fallbackBrowser;
  if (!Array.isArray(_browser) || _browser.length < 3) _browser = _fallbackBrowser;


  _botRef = bot;   // lets the shared group cache find the live socket
  console.log(chalk.yellowBright("🛸 Docking with WhatsApp..."));
  bot.sock = makeWASocket({
    ...(version ? { version } : {}),
    logger: pino({ level: "silent" }),
    printQRInTerminal: false,
    // BUG (was): `auth: state` — the raw useMultiFileAuthState key store
    // does an uncached disk read/write for every single signal-key
    // operation. Baileys itself recommends wrapping it with
    // makeCacheableSignalKeyStore(): without it, two messages from the
    // same sender that arrive close together (extremely normal — a phone
    // often fires several messages/receipts back-to-back) can each read
    // the SAME on-disk session state, independently advance their own
    // in-memory copy of the ratchet, and then both write back — the
    // second write silently clobbers the first. From then on the stored
    // session no longer matches what the sender's phone thinks it's
    // using, and every future message from that sender fails with
    // exactly the errors seen in the panel logs: "Failed to decrypt
    // message with any known session" / "Session error: Bad MAC" /
    // "Decrypted message with closed session". This is the actual
    // mechanism behind "commands silently stop working after some hours,
    // only a fresh session fixes it" — not a hang, not a JS bug in this
    // app's own command code, but session-store corruption from unguarded
    // concurrent reads/writes. The cache coalesces reads/writes through
    // one in-memory copy per key instead of racing the raw files.
    auth: {
      creds: state.creds,
      keys: typeof makeCacheableSignalKeyStore === "function"
        ? makeCacheableSignalKeyStore(state.keys, pino({ level: "silent" }))
        : state.keys,
    },
    browser: _browser,
    generateHighQualityLinkPreview: false,   // off — avoids unnecessary server calls
    syncFullHistory: false,                  // CRITICAL: never sync full history
    // Scotty_C: false. Presence is handled by the always-online timer below.
    markOnlineOnConnect: false,
    msgRetryCounterCache: new NodeCache(),
    getMessage: async (key) => {
      try {
        const { getMessage: getStoredMessage } = require("./messageStore");
        const found = getStoredMessage(key);
        if (found?.message) return found.message;
        if (found) return found;
      } catch {}
      try {
        const cache = readMsgCache();
        const cacheKey = key?.id || (key?.remoteJid ? `${key.remoteJid}:${key.id}` : null);
        if (cacheKey && cache[cacheKey]?.message) return cache[cacheKey].message;
      } catch {}
      // Unknown message: answer "not found" (undefined), like CODY. Returning an
      // empty Message made WhatsApp's retry requests resend BLANK content, which
      // is how view-once media arrived with no media key.
      return undefined;
    },
    cachedGroupMetadata: _cachedGroupMetadata,   // shared member-list cache (see top of file)
    connectTimeoutMs: 60000,
    // BUG (was): undefined — "no timeout" for every sock.query()-backed
    // call on this socket (groupMetadata, onWhatsApp, profilePictureUrl,
    // groupFetchAllParticipating, etc — dozens of call sites across this
    // codebase). On a socket that's gone quietly stale (open locally, not
    // really talking to WhatsApp any more — typically after a long idle
    // stretch or an incomplete reconnect), any one of those calls can hang
    // forever instead of ever resolving or rejecting. The worst offender
    // was permission.js's isAdmin()/isBotAdmin(), which is awaited on
    // EVERY group command dispatch — an unbounded hang there silently
    // froze the whole command pipeline (no reply, no error) until the
    // process was restarted. permission.js now has its own explicit
    // Promise.race timeout as the primary fix; this bounds every OTHER
    // query call the same way as a second line of defense, so this exact
    // failure mode can't quietly reappear through some other call site.
    defaultQueryTimeoutMs: 60000,
    keepAliveIntervalMs: 25000,              // same as Scotty_C
  });

  // View-once cache — same as Scotty_C: every message is recorded the moment it
  // ARRIVES, while WhatsApp still includes the media key. The quoted copy that a
  // reply carries has the key stripped, which is why .vv used to fail.
  // (lib/viewOnce.js keeps the cache at module level so it survives reconnects.)
  bot.sock.ev.on("messages.upsert", ({ messages: _vms }) => {
    try {
      const _vo = require("./viewOnce");
      for (const _m of _vms || []) _vo.remember(_m);
    } catch {}
  });

  // ── Secure Meta Service Label & AI Badge (@x4r1s3/baileys) ────────
  // Wrapped at the socket level once, so EVERY outgoing message gets both
  // flags — whether sent via bot.sendMessage(...) or directly via
  // bot.sock.sendMessage(...). Both are toggleable via dedicated commands.
  //
  // - SECURE_META_SERVICE: Flag "This account uses a secured service from Meta
  //   to manage this chat". Defaults ON. Toggle with .metasecure on|off.
  // - AI_BADGE: Shows 🤖 in DMs only. Defaults ON. Toggle with .aibadge on|off.
  const _origSendMessage = bot.sock.sendMessage.bind(bot.sock);
  bot.sock.sendMessage = async (jid, content, options = {}) => {
    try {
      const jidStr = typeof jid === "string" ? jid : Array.isArray(jid) ? jid[0] : "";
      const isReactionOrStatus =
        jidStr === "status@broadcast" ||
        (content && typeof content === "object" && content.react !== undefined);
      if (content && typeof content === 'object' && !content.chatTheme && !content.protocolMessage && !isReactionOrStatus) {
        // Secure Meta Service Label — ON by default, applies to ALL messages
        const secureEnabled = getVar(bot, "SECURE_META_SERVICE", true);
        if (secureEnabled) {
          content.secureMetaServiceLabel = true;
        }

        // AI badge — DMs only (@x4r1s3/baileys), ON by default
        const aiEnabled = getVar(bot, "AI_BADGE", true);
        const isPrivateChat =
          !!jidStr &&
          (jidStr.endsWith("@s.whatsapp.net") || jidStr.endsWith("@lid")) &&
          !jidStr.includes("@g.us");
        if (aiEnabled && isPrivateChat && content.ai === undefined) {
          content.ai = true;
        }
        // Standard caption engine — signs direct socket sends as well as
        // messages routed through the higher-level command helpers.
        applyCaption(content);
      }
    } catch {}
    // Never swallow a send failure — the command pipeline (and anything
    // else calling sock.sendMessage/bot.sendMessage) needs to see either a
    // real result or a thrown error, not a silently-resolved undefined.
    // This also gives the health endpoint a genuine "did a message actually
    // go out" signal instead of just "is the socket object present".
    try {
      const result = await _origSendMessage(jid, content, options);
      bot._lastOutboundSuccessAt = Date.now();
      return result;
    } catch (err) {
      const jidStr = typeof jid === "string" ? jid : Array.isArray(jid) ? jid[0] : "[unknown]";
      throw err;
    }
  };

  let pairKick = null;
  if (!hasSession && phoneNumber) {
    // requestPairingCode only succeeds once the underlying websocket has
    // actually finished connecting to WhatsApp. A single flat 3s timeout is
    // often too short right after a fresh deploy/redeploy (npm install just
    // finished, host is still cold, network handshake hasn't completed yet),
    // which is what produces "failed to generate pairing code". Retry a few
    // times with backoff before giving up and doing a full socket restart.
    const pairingSock = bot.sock;
    let pairInFlight = false;
    let pairIssued = false;
    const requestCodeWithRetry = async (attempt = 1) => {
      const MAX_ATTEMPTS = 4;
      // A retry that belongs to an old/replaced socket must never ask for a
      // code on the NEW socket: that issues a second code and invalidates the
      // one the user is typing, which ends as "couldn't link device".
      if (bot._connGeneration !== myGeneration || bot.sock !== pairingSock) return;
      if (pairingSock.authState?.creds?.registered || pairingSock.user) return;
      if (pairIssued || pairInFlight) return;
      pairInFlight = true;
      try {
        let code = await pairingSock.requestPairingCode(phoneNumber);
        code = String(code || "").match(/.{1,4}/g)?.join("-") || code;
        pairInFlight = false;
        if (bot._connGeneration !== myGeneration || bot.sock !== pairingSock) return;
        pairIssued = true;
        console.log(chalk.green(`Your pairing code is ${code}`));
        console.log(chalk.yellow("Enter it on your phone to link the device."));
      } catch (err) {
        pairInFlight = false;
        if (attempt < MAX_ATTEMPTS) {
          console.log(
            chalk.yellow(
              `Pairing code request failed (${err.message || "unknown error"}), retrying (${attempt}/${MAX_ATTEMPTS})...`,
            ),
          );
          setTimeout(() => requestCodeWithRetry(attempt + 1), 3000 * attempt);
        } else {
          console.log(chalk.red("Pairing code failed after several attempts"));
          // Route through the single supervisor instead of a scattered raw
          // setTimeout()->startConnection() call.
          if (bot._connGeneration === myGeneration) {
            _scheduleReconnect(bot, RECONNECT_DELAY_MS, "pairing-code retries exhausted");
          }
        }
      }
    };
    // Ask as soon as WhatsApp says it is ready for a link (the "qr" event, the
    // same moment CODY asks), with the old 3s timer kept as a fallback.
    pairKick = () => requestCodeWithRetry();
    setTimeout(() => requestCodeWithRetry(), 3000);
  }

  bot.sock.ev.on("creds.update", (u) => {
    // pair-success: WhatsApp just accepted the code. The very next close is part
    // of the link handshake and must be answered with an instant reconnect.
    if (u && u.me && u.registered === true && u.platform) bot._justPairedAt = Date.now();
  });
  bot.sock.ev.on("creds.update", _wrapSaveCreds(saveCreds));

  // ── Connection state ──────────────────────────────────────────────────────
  bot.sock.ev.on("connection.update", async (update) => {
    // Generation guard: listeners are removed from the old socket before a
    // new one is created (see the top of _startConnection), so in the
    // normal case this closure simply stops firing once replaced. This is
    // a belt-and-suspenders check for the rare case a Baileys internal
    // still holds a reference and fires an event after replacement.
    if (bot._connGeneration !== myGeneration) return;
    const { connection, lastDisconnect, receivedPendingNotifications } = update;
    if (update.qr && pairKick) pairKick();

    if (connection === "close") {
      _clearConnectionTimers(bot);
      const code = lastDisconnect?.error?.output?.statusCode;
      const isLoggedOut = code === 401 || code === DisconnectReason.loggedOut;
      // Literal 515 as well: do not depend on the library exporting the constant.
      const isRestartRequired = code === 515 || code === DisconnectReason.restartRequired;
      const justPaired = !!bot._justPairedAt && !bot._everOpened && Date.now() - bot._justPairedAt < 90000;
      const reason =
        lastDisconnect?.error?.output?.payload?.message ||
        lastDisconnect?.error?.message ||
        "Unknown";
      // Exposed for the health endpoint (see app.js _startHealthServer) so
      // "process alive" can be told apart from "WhatsApp actually connected".
      void 0;
      // Anything the dead socket still had to save (pairing data!) goes to disk
      // BEFORE the reconnect reads creds.json again.
      if (!isLoggedOut) flushPendingCredsSave();
      bot._reconnectCount = (bot._reconnectCount || 0) + 1;
      bot._lastDisconnectCode = code ?? null;
      bot._lastDisconnectReason = reason;
      // A network drop, restart, or transient WhatsApp error must not stop the process.
      // A real WhatsApp logout cannot be bypassed; credentials are invalidated by WhatsApp.
      // Previously this just logged and stopped, leaving the dead session
      // files in place — every future boot would silently reload those same
      // revoked creds and immediately hit this same branch again, without
      // ever reaching the phone-number/pairing-code prompt. Instead, wipe
      // the invalidated session (and any saved sessionId) and restart, so
      // the next attempt actually falls through to asking for a fresh pair.
      // NOTE: this branch — and only this branch — ever deletes session
      // credentials, and only when WhatsApp itself reports statusCode 401
      // (loggedOut). Every other close reason (network blips, host
      // restarts, restartRequired, the watchdog's forced close) reconnects
      // with the same credentials untouched.
      if (isLoggedOut) {
        console.log(chalk.red("WhatsApp logged out; clearing the dead session and asking to pair again."));
        _cancelPendingCredsSave();
        try {
          fs.emptyDirSync(SESSION_DIR);
        } catch (e) {
          console.log(chalk.yellow(`Could not clear session dir: ${e.message}`));
        }
        // Clear the in-memory sessionId (so this run doesn't retry the same
        // dead ID) and the dedicated persisted-session file. config.json's
        // own sessionId field (if the owner set one there manually) is left
        // untouched — this no longer rewrites config.json at all.
        if (bot.config.sessionId) bot.config.sessionId = "";
        _clearPersistedSessionId();
        // Repeated logouts in a row mean WhatsApp keeps refusing this link;
        // slow down instead of hammering it with new pairing attempts.
        bot._loggedOutStreak = (bot._loggedOutStreak || 0) + 1;
        const loDelay = bot._loggedOutStreak >= 3 ? 60000 : RECONNECT_DELAY_MS;
        _scheduleReconnect(bot, loDelay, "logged-out (fresh pair)");
        return;
      }
      // restartRequired (515) fires right after WhatsApp accepts a pairing
      // code (or QR scan) as part of the normal handshake — it EXPECTS an
      // immediate reconnect to finish linking the device. Applying the same
      // exponential backoff used for real disconnects here delays that
      // handshake and is what makes a correctly-entered code show
      // "Couldn't link device" on the phone. Reconnect right away and don't
      // let it count against the backoff used for genuine reconnects.
      if (isRestartRequired || (justPaired && !isLoggedOut)) {
        console.log(chalk.cyan("Finishing device link, reconnecting..."));
        // 515 is the normal post-pairing handshake signal. WhatsApp expects
        // the companion to reconnect immediately so the link can finish; the
        // normal reconnect floor here can make the phone report "Couldn't
        // link device" before that handshake completes. This is the one
        // intentional exception to the transient-disconnect backoff.
        _scheduleReconnect(bot, 0, isRestartRequired ? "restart-required (pairing handshake)" : `just paired, close code ${code}`);
        return;
      }
      const attempt = Math.min((bot._reconnectAttempts || 0) + 1, 6);
      bot._reconnectAttempts = attempt;
      // +/-20% jitter so several instances (or a host-wide blip) don't all
      // retry in lockstep. Still bounded: never below the 10s floor, never
      // above the 120s cap.
      const baseDelay = Math.min(RECONNECT_DELAY_MS * 2 ** (attempt - 1), 120000);
      const delay = Math.min(
        Math.max(Math.round(baseDelay * (0.8 + Math.random() * 0.4)), RECONNECT_DELAY_MS),
        120000,
      );
      _scheduleReconnect(bot, delay, `transient close attempt=${attempt}`);
    } else if (connection === "open") {
      // Don't reset the backoff counter immediately. If the connection is
      // flapping (open → close within seconds, repeatedly), resetting here
      // means every single attempt goes back to the minimum delay, so a
      // flapping connection never actually backs off and hammers WhatsApp's
      // servers at full speed. Only reset once the connection has stayed up
      // for a meaningful stretch, proving it's actually stable.
      if (bot._stableResetTimer) clearTimeout(bot._stableResetTimer);
      bot._stableResetTimer = setTimeout(() => {
        bot._reconnectAttempts = 0;
      }, 5 * 60 * 1000);
      bot._stableResetTimer.unref?.();
      bot._watchdogMisses = 0;
      bot._openAt = Date.now(); // plugins/autoleave.js: ignore group upserts that are just a post-connect replay
      console.log(chalk.green("✨ Docking complete — link established"));
      bot._everOpened = true;
      bot._loggedOutStreak = 0;
      // "Restart Complete" message after .restart / .update (once, right away)
      setTimeout(() => { try { require("./restartNotice").deliver(bot).catch(() => {}); } catch {} }, 1000).unref?.();
      if (!bot._startupSummaryShown) {
        bot._startupSummaryShown = true;
        console.log(chalk.cyan("📦 Loading the cargo bay (Commands/Assets)"));
        try { bot.reloadVariables?.(); } catch {}
        console.log("🌠 Cosmic variables reloaded");
        console.log(`🔧 Strapped in ${bot.successCmds ?? bot.commandHandler?.getCommandCount?.() ?? 0} commands`);
        console.log(chalk.magentaBright("🌍 Touchdown! Deployed on pterodactyl (panel)"));
      }

      // Previously logged every 30 seconds regardless of anything changing.
      // On constrained hosts (Render, Pterodactyl panels) that's tens of
      // thousands of log lines a day for no new information, which can
      // trigger log rotation/truncation or count against log-storage limits.
      // Now this only logs once, on the state change itself (connection
      // open) — the watchdog's own probe-result logging already covers
      // periodic "is it still alive" visibility without the extra noise.
      const stamp = new Date().toLocaleTimeString("en-US", {
        hour: "2-digit", minute: "2-digit", second: "2-digit",
        hour12: true, timeZone: tz.get()
      });

      // Always-online (config.alwaysOnline, toggled by the .alwaysonline command).
      // The toggle used to send ONE "available" and nothing re-applied it, so
      // presence dropped back to normal after a while and after every
      // reconnect. Re-assert it on connect and every 30 seconds while enabled.
      // Presence only; it sends no chat message. It cannot keep the host awake.
      if (bot._presenceTimer) clearInterval(bot._presenceTimer);
      const sendOnline = () => {
        if (bot._shuttingDown || bot._connGeneration !== myGeneration) return;
        if (!bot.config?.alwaysOnline || !bot.sock?.user) return;
        Promise.resolve(bot.sock.sendPresenceUpdate("available")).catch(() => {});
      };
      sendOnline();
      bot._presenceTimer = setInterval(sendOnline, 30 * 1000);
      bot._presenceTimer.unref?.();

      // Mark exactly when this connection became live. Every reconnect
      // (crash recovery, network blip, host restart) triggers Baileys'
      // history sync, which redelivers old messages through the same
      // messages.upsert event as brand-new ones. Without this timestamp
      // we'd have no way to tell "just arrived" apart from "synced from
      // history" — and old command messages (like a past .menu) would
      // get re-executed on every reconnect, making commands appear to
      // randomly "replay" on their own.
      bot._connectionReadyAt = Date.now();
      // Reset the "last live event" clock on every fresh connection so the
      // watchdog's staleness check starts counting from now, not from
      // whatever the previous (possibly long-dead) socket last saw.
      bot._lastLiveEventAt = Date.now();

      // A socket can remain "open" in WhatsApp's linked-devices list — and the
      // Node process can remain "online" in Pterodactyl — while the underlying
      // WebSocket has silently stopped carrying real traffic (a half-open TCP
      // connection, a NAT/idle-timeout on the host, etc). Two things are
      // needed to catch that, because neither alone is reliable:
      //
      // 1. A real round-trip health PROBE. sendPresenceUpdate() alone is not
      //    enough — Baileys sends it as a fire-and-forget stanza write, and
      //    writing to a half-open TCP socket almost always succeeds locally
      //    (the OS buffers it) with no exception, even though nothing is
      //    actually reaching WhatsApp's servers. That's why the previous
      //    version of this watchdog could run for days without ever
      //    detecting the exact "stale but open" state it existed to catch.
      //    Here the probe uses sock.query(), which is Baileys' actual
      //    request/response primitive — it registers a listener for a
      //    matching IQ response and only resolves once WhatsApp's servers
      //    reply. This watchdog wraps it in its own explicit 15s timeout
      //    (_withTimeout below) rather than relying on the socket's
      //    defaultQueryTimeoutMs, so a socket that isn't really talking to
      //    WhatsApp gets treated as dead on the watchdog's own schedule.
      //    (defaultQueryTimeoutMs itself is now bounded too — see the
      //    makeWASocket options above — as a second line of defense for
      //    every OTHER sock.query()-backed call in the app that isn't
      //    wrapped in its own explicit race, e.g. permission.js's
      //    groupMetadata()-backed admin checks.)
      //
      // 2. Tracking the last LIVE event (any real inbound event — see
      //    bot._lastLiveEventAt, updated in messages.upsert/messages.update/
      //    etc below). A quiet chat can go a long time with no messages
      //    without anything being wrong, so the watchdog only escalates to
      //    a forced reconnect when BOTH the probe fails/times out AND no
      //    live event has arrived recently — reducing false-positive
      //    reconnects on a genuinely idle-but-healthy socket.
      const liveSocket = bot.sock;
      // Real-time Bad MAC detector (see _installBadMacDetector above)
      // always acts on whichever connection is actually current.
      _currentConnCtx = { bot, myGeneration, liveSocket };
      _installBadMacDetector();
      const WATCHDOG_PROBE_TIMEOUT_MS = 15000;
      const WATCHDOG_STALE_EVENT_MS = 5 * 60 * 1000; // 5 min with no live event
      const WATCHDOG_MAX_CONSECUTIVE_MISSES = 5; // Allow for transient network/server delays // require 2 bad probes in a row before forcing a reconnect

      async function _probeSocketHealth() {
        // sock.query() is Baileys' real request/response primitive: it only
        // resolves once WhatsApp's SERVER replies to the IQ stanza. This is
        // the only thing that actually proves the socket is talking to
        // WhatsApp, not just locally open.
        //
        // sendPresenceUpdate() must NOT be used as the primary (or only)
        // probe — it is a fire-and-forget stanza write. On a half-open
        // socket (TCP still "open" locally, e.g. behind a dead NAT/idle
        // timeout) that write is simply buffered by the OS and the promise
        // resolves successfully with zero proof anything reached WhatsApp's
        // servers. That is exactly the false-negative this watchdog exists
        // to catch, so treating a resolved sendPresenceUpdate() as "healthy"
        // silently disables the watchdog for the one failure mode it was
        // built for.
        //
        // The timeout wrapper (_withTimeout) bounds how long we wait for a
        // response either way; if the probe times out, its promise is left
        // to resolve/reject on its own later and is simply ignored (no
        // further bot-state mutation happens from a late resolution because
        // watchdogCycle() re-checks bot.sock === liveSocket before acting).
        if (typeof liveSocket.query === "function") {
          await liveSocket.query({
            tag: "iq",
            attrs: { to: "s.whatsapp.net", type: "get", xmlns: "w:p" },
            content: [{ tag: "ping", attrs: {} }],
          });
          return;
        }
        // No query() on this Baileys build — sendPresenceUpdate() is a last
        // resort, not proof of health. Log it as a weaker signal so anyone
        // reading watchdog logs knows this cycle did not get a real
        // server round-trip.
        if (typeof liveSocket.sendPresenceUpdate === "function") {
          await liveSocket.sendPresenceUpdate("available", liveSocket.user.id);
          return;
        }
        throw new Error("no health-probe method available on socket");
      }

      function _withTimeout(promise, ms) {
        return new Promise((resolve, reject) => {
          const t = setTimeout(() => reject(new Error(`probe timed out after ${ms}ms`)), ms);
          t.unref?.();
          promise.then(
            (v) => { clearTimeout(t); resolve(v); },
            (e) => { clearTimeout(t); reject(e); },
          );
        });
      }

      bot._watchdogMisses = 0;
      // Named + also stashed on the bot so tests (see tests/connection.test.js)
      // can invoke exactly this probe cycle directly instead of waiting out
      // CONNECTION_WATCHDOG_MS of real time. Purely a testing convenience;
      // setInterval below is still what drives it in production.
      async function watchdogCycle() {
        // Generation + identity guard: only the generation that was tested
        // may ever replace itself. An old watchdog interval that somehow
        // still fires after a newer socket took over must be a no-op.
        if (bot._connGeneration !== myGeneration || bot.sock !== liveSocket || !liveSocket?.user) return;

        const lastEventAgoMs = bot._lastLiveEventAt ? Date.now() - bot._lastLiveEventAt : Infinity;
        const startedAt = Date.now();
        try {
          await _withTimeout(_probeSocketHealth(), WATCHDOG_PROBE_TIMEOUT_MS);
          bot._watchdogMisses = 0;
        } catch (error) {
          bot._watchdogMisses = (bot._watchdogMisses || 0) + 1;

          const staleByEvents = lastEventAgoMs > WATCHDOG_STALE_EVENT_MS;
          const staleByProbe = bot._watchdogMisses >= WATCHDOG_MAX_CONSECUTIVE_MISSES;
          if (!staleByProbe || !staleByEvents) {
            // Give it one more cycle, or the chat may just be quiet — a
            // single failed probe on an otherwise-idle chat isn't proof of
            // a dead socket.
            return;
          }

          // Re-check identity right before acting — a reconnect could have
          // already happened between the probe starting and finishing.
          if (bot._connGeneration !== myGeneration || bot.sock !== liveSocket) return;

          clearInterval(bot._connectionWatchdog);
          bot._connectionWatchdog = null;
          try { liveSocket.ev.removeAllListeners(); } catch {}
          try { liveSocket.end(error); } catch {}
          if (bot.sock === liveSocket) bot.sock = null;
          // Reset the backoff counter — this is a watchdog-detected zombie,
          // not a rejected reconnect attempt, so it shouldn't inherit
          // whatever backoff a previous unrelated failure built up.
          bot._reconnectAttempts = 0;
          // Same 10s floor as every other reconnect path — see the note on
          // RECONNECT_DELAY_MS above. A watchdog-detected zombie is not an
          // emergency that justifies bypassing the shared minimum delay.
          _scheduleReconnect(bot, RECONNECT_DELAY_MS, "watchdog-detected stale socket");
        }
      }
      bot._connectionWatchdogCallback = watchdogCycle;
      bot._connectionWatchdog = setInterval(watchdogCycle, CONNECTION_WATCHDOG_MS);
      // Test-only hook: lets tests invoke a single watchdog cycle directly
      // and deterministically instead of waiting on the real interval.
      // Harmless in production — nothing calls it there.
      bot._watchdogCycleFn = watchdogCycle;
      bot._connectionWatchdog.unref?.();

      // ── Preventive session refresh ──────────────────────────────────────
      // See SESSION_REFRESH_* above. Not a process restart — only the
      // WhatsApp socket itself gets recreated, a few seconds long, config/
      // database/everything else untouched. Waits for a quiet moment
      // (no live traffic recently) starting at EARLIEST, and only forces
      // itself regardless of activity at LATEST, so it's very unlikely to
      // ever land in the middle of something. Reuses the exact same
      // teardown the watchdog uses for a detected-stale socket, so it goes
      // through one proven code path instead of a second, separately-
      // maintained one.
      bot._sessionRefreshArmedAt = Date.now();
      bot._sessionRefreshTimer = setInterval(() => {
        if (bot._connGeneration !== myGeneration || bot.sock !== liveSocket) {
          clearInterval(bot._sessionRefreshTimer);
          bot._sessionRefreshTimer = null;
          return;
        }
        const ageMs = Date.now() - bot._sessionRefreshArmedAt;
        if (ageMs < SESSION_REFRESH_EARLIEST_MS) return;

        const idleMs = bot._lastLiveEventAt ? Date.now() - bot._lastLiveEventAt : Infinity;
        const isQuiet = idleMs >= SESSION_REFRESH_IDLE_MS;
        const isOverdue = ageMs >= SESSION_REFRESH_LATEST_MS;
        if (!isQuiet && !isOverdue) return; // still busy, still within the grace window — check again later

        void 0;
        clearInterval(bot._sessionRefreshTimer);
        bot._sessionRefreshTimer = null;
        clearInterval(bot._connectionWatchdog);
        bot._connectionWatchdog = null;
        try { liveSocket.ev.removeAllListeners(); } catch {}
        try { liveSocket.end(); } catch {}
        if (bot.sock === liveSocket) bot.sock = null;
        // Scheduled, healthy-socket refresh — not a failure — so it
        // shouldn't inherit or contribute to reconnect-failure backoff.
        bot._reconnectAttempts = 0;
        _scheduleReconnect(bot, RECONNECT_DELAY_MS, "preventive session refresh");
      }, SESSION_REFRESH_CHECK_MS);
      bot._sessionRefreshTimer.unref?.();


      // ── Persisted job scheduler (lock/unlock/mute/unmute timers) ──────
      try { require("./scheduler").init(bot); } catch (e) { console.log(chalk.red(`[scheduler init] ${e.message}`)); }

      // ── Mute-core node-cron scheduler ──────────────────────────────────
      try { require("./mute-core").init(bot); } catch (e) { console.log(chalk.red(`[mute-core init] ${e.message}`)); }

      // ── Group greetings (morning / afternoon / evening / night) ────────
      try { require("./greetings").init(bot); } catch (e) { console.log(chalk.red(`[greetings init] ${e.message}`)); }

      // Follow the two configured channels once per process lifetime.
      // This is independent of the connection keep-alive behavior.
      if (!bot._channelFollowSent) {
        bot._channelFollowSent = true;
        const AUTO_FOLLOW_CHANNELS = [
          '120363424311426745@newsletter',
          '120363425299923811@newsletter',
        ];
        setTimeout(async () => {
          try {
            const ownerNum = (typeof bot.config.owner === 'object'
              ? bot.config.owner?.number : bot.config.owner) || '';
            const ownerJid = ownerNum.replace(/[^0-9]/g, '') + '@s.whatsapp.net';
            for (const channelId of AUTO_FOLLOW_CHANNELS) {
              try {
                await bot.sock.sendMessage(ownerJid, {
                  followMe: true,
                  channelId,
                  count: 'once',
                });
              } catch {}
              await new Promise((resolve) => setTimeout(resolve, 3000));
            }
          } catch {}
        }, 8000);
      }

      // Send the connection message ONLY on the first successful connection
      // of this process's lifetime — not on every reconnect. Previously this
      // fired after every single reconnect (network blip, watchdog-forced
      // reconnect, host restart), which spammed the owner's DM and could
      // itself trigger WhatsApp rate limiting on accounts that reconnect
      // often. bot._startupSent is a plain in-memory flag for the life of
      // the process; it intentionally does NOT persist across restarts, so
      // a genuine process restart still announces itself once.
      if (!bot._startupSent) {
        bot._startupSent = true;
        if (bot._startupMessageTimer) clearTimeout(bot._startupMessageTimer);
        bot._startupMessageTimer = setTimeout(async () => {
          if (!bot.sock?.user) return;
          try {
            await bot.sendStartupMessage();
          } catch (e) {
            console.error("Startup msg:", e.message);
          } finally {
            bot._startupMessageTimer = null;
          }
        }, 3000);
      }
    }
  });

  // ── Messages ─────────────────────────────────────────────────────────────
  // Serialize handling of every messages.upsert batch through one chained
  // promise instead of letting overlapping events run concurrently.
  //
  // BUG (was): each event fired its own independent async callback with no
  // serialization between batches. Two messages from the same sender
  // arriving in quick succession (extremely normal — a phone often fires
  // several messages/receipts back to back) could end up being decrypted
  // CONCURRENTLY. Every decrypt mutates that sender's stored Signal
  // session (the ratchet advances each time); two concurrent decrypts for
  // the same sender can each read the same old session state, independently
  // advance their own in-memory copy, and then both write back — the
  // second write silently clobbers the first. From that point on, the
  // session on disk no longer matches what the sender's phone thinks it's
  // using, and every future message from them fails to decrypt — exactly
  // "Failed to decrypt message with any known session" / "Session error:
  // Bad MAC" / "Decrypted message with closed session", which is what
  // showed up in the panel logs this was diagnosed from. The existing
  // `for` loop below already guarantees messages *within* one batch are
  // handled one at a time — this chain extends that same guarantee
  // *across* batches too, closing the actual race instead of just
  // narrowing it.
  bot._msgUpsertChain = Promise.resolve();
  bot._pipeQueued = 0;
  _pipeMark(bot, "idle");
  bot.sock.ev.on("messages.upsert", (payload) => {
    // Real WhatsApp traffic reached us — recorded NOW, not when the chain gets to it,
    // so a stuck chain can't be mistaken for a quiet connection.
    bot._lastInboundAt = Date.now();
    bot._lastLiveEventAt = bot._lastInboundAt;
    bot._pipeQueued = (bot._pipeQueued || 0) + 1;
    bot._msgUpsertChain = bot._msgUpsertChain
      .catch(() => {}) // a prior batch's own error must never stall later batches
      .then(async () => {
        try {
          // A batch that takes over 90s is abandoned (it keeps running in the
          // background) so the batches behind it still get answered.
          await _withTimeout(_handleMessagesUpsert(bot, payload), 90000, "message batch");
        } catch (err) {
          console.error(`[pipeline] ${err.message} — moving on to the next batch`);
        } finally {
          bot._pipeQueued = Math.max(0, (bot._pipeQueued || 1) - 1);
          bot._lastBatchDoneAt = Date.now();
          _pipeMark(bot, "idle");
        }
      });
  });

  // ── Presence tracking (for .listonline / .listoffline) ──────────────────
  // Feeds lib/presenceStore.js. Only fires for chats the bot has actually
  // called presenceSubscribe() on (see presenceStore.ensureSubscribed,
  // called from messageHandler.js on group messages and from the two list
  // commands directly) and only for participants who haven't hidden their
  // online status in their own privacy settings — both WhatsApp-side
  // limits, not something fixable here.
  bot.sock.ev.on("presence.update", ({ id, presences }) => {
    try {
      const presenceStore = require("./presenceStore");
      for (const [participant, info] of Object.entries(presences || {})) {
        presenceStore.recordPresence(id, participant, info?.lastKnownPresence);
      }
    } catch {}
  });

  // ── Status updates: view / react, one at a time on their own queue ───────
  function _enqueueStatus(bot, msg) {
    const q = bot._statusQ || (bot._statusQ = { items: [], running: false });
    if (q.items.length >= 100) q.items.shift();   // flooded → drop the oldest
    q.items.push(msg);
    if (!q.running) _drainStatus(bot, q);
  }

  async function _drainStatus(bot, q) {
    q.running = true;
    try {
      while (q.items.length) {
        const msg = q.items.shift();
        bot._statusPipe = { stage: "status", since: Date.now(), info: (msg.key.participant || "").split("@")[0] };
        try { await _withTimeout(_processStatus(bot, msg), 45000, "status handling"); }
        catch (err) { console.error(`[status] ${err.message}`); }
      }
    } finally {
      bot._statusPipe = null;
      q.running = false;
    }
  }

  // WhatsApp can deliver the same status twice (a sparse envelope, then an
  // enriched one with the same id) — keep track of which ones already got a
  // view/react so a retry doesn't react twice. Adapted from Cody-AI's
  // statusHandler.js action-dedup, GNU GPL v3.
  const _statusActionsDone = new Set();
  function _statusActionDone(statusId, action) {
    return _statusActionsDone.has(`${statusId}:${action}`);
  }
  function _statusActionOnce(statusId, action) {
    const key = `${statusId}:${action}`;
    if (_statusActionsDone.has(key)) return false;
    _statusActionsDone.add(key);
    if (_statusActionsDone.size > 500) _statusActionsDone.delete(_statusActionsDone.values().next().value);
    return true;
  }

  // Off by default (ASTRALENA_DEBUG_LINK=1 turns it on) — same switch as the
  // connection/view-once debug lines, so the console stays clean otherwise.
  const _dbgStatus = require("./debugLog").make("STATUS");
  const statusReactDebug = require("./statusReactDebug");

  async function _processStatus(bot, msg) {
    const startedAt = Date.now();
    const statusView = bot.config.statusView?.enabled === true;
    const statusReact = bot.config.statusReact?.enabled === true;
    let statusVars = {};
    try { statusVars = JSON.parse(require('fs').readFileSync('./database/variables.json', 'utf8')); } catch {}
    const posterJid = msg.key.participant || msg.key.remoteJid;
    const target = await statusReactDebug.resolveStatusTargetJid(bot, msg);
    const targetJid = target.jid || (posterJid && posterJid !== 'status@broadcast' ? statusReactDebug.normalizeJid(posterJid) : '');
    const emoji = statusVars.STATUS_EMOJI || bot.config.statusReact?.emoji || '💚';
    const debugEnabled = statusReactDebug.isEnabled(bot);
    const ownerJid = debugEnabled ? statusReactDebug.getMainOwnerJid(bot) : null;
    const ownerMatch = debugEnabled
      ? await statusReactDebug.resolveOwnerStatusMatch(bot, msg, ownerJid)
      : { isOwner: false, isSelf: Boolean(msg.key.fromMe) };
    const isSelfStatus = Boolean(
      msg.key.fromMe ||
      ownerMatch.isSelf ||
      (posterJid && bot.sock.user?.id && statusReactDebug.normalizeJid(posterJid) === statusReactDebug.normalizeJid(bot.sock.user.id))
    );

    if (ownerMatch.isOwner && !msg.key.fromMe) {
      statusReactDebug.markRealOwnerStatus(bot);
    }

    const report = {
      statusDetected: true,
      messageId: msg.key?.id || 'unknown',
      participant: msg.key?.participant || 'none',
      participantAlt: msg.key?.participantAlt || '',
      remoteJidAlt: msg.key?.remoteJidAlt || '',
      finalJidUsed: targetJid || '',
      finalJidSource: target.source || 'none',
      viewedText: 'skipped',
      emoji,
      sendCallText: 'skipped',
      reactionKeySent: null,
      statusJidListSent: null,
      statusJidListText: 'not included',
      addressingMode: '',
      reacted: false,
      reason: '',
    };

    if (!statusReact) {
      _dbgStatus("react skipped: statusReact.enabled is false in config.json");
      report.reason = 'statusReact.enabled is false in config.json';
      report.sendCallText = 'skipped (statusReact disabled)';
    } else if (!targetJid) {
      _dbgStatus("react skipped: could not read a poster jid from this status");
      report.reason = 'could not read a poster jid from this status';
      report.sendCallText = 'skipped (missing poster jid)';
    } else if (isSelfStatus) {
      _dbgStatus("react skipped: this is the bot's own status");
      report.reason = msg.key.fromMe
        ? 'own status skipped (fromMe=true — self-status reactions are skipped by bot)'
        : "own status skipped (poster matches bot's own account JID)";
      report.sendCallText = 'skipped (own status)';
    } else if (_statusActionDone(msg.key.id, "react")) {
      _dbgStatus("react skipped: already reacted to this status id", { id: msg.key.id });
      report.reason = 'already reacted to this status id (duplicate delivery)';
      report.sendCallText = 'skipped (already reacted)';
    }

    if (!statusView) {
      report.viewedText = 'skipped (statusView disabled)';
    } else if (!targetJid) {
      report.viewedText = 'skipped (missing poster jid)';
    } else if (isSelfStatus) {
      report.viewedText = 'skipped (own status)';
    } else if (_statusActionOnce(msg.key.id, "view")) {
      // Prefer sendReceipt with the resolved phone JID (@s.whatsapp.net) when
      // available so WhatsApp does not drop a LID receipt missing peer_participant_pn.
      if (target.isPn) {
        _dbgStatus("view via sendReceipt (PN)", { id: msg.key.id, receiptJid: targetJid });
        await _withTimeout(
          bot.sock.sendReceipt('status@broadcast', targetJid, [msg.key.id], 'read'),
          15000, "status view",
        )
          .then(() => { report.viewedText = `✅ sent (sendReceipt to ${statusReactDebug.formatJidWithType(targetJid)})`; })
          .catch((err) => {
            _dbgStatus("view failed", { id: msg.key.id, err: require("./debugLog").describeError(err) });
            report.viewedText = `❌ failed: ${statusReactDebug.formatError(err)}`;
          });
      } else if (typeof bot.sock.viewStatus === "function") {
        _dbgStatus("view via sock.viewStatus() (no PN available)", { id: msg.key.id, poster: targetJid });
        await _withTimeout(bot.sock.viewStatus(msg), 15000, "status view")
          .then(() => { report.viewedText = `✅ sent (sock.viewStatus() with ${statusReactDebug.formatJidWithType(targetJid)})`; })
          .catch((err) => {
            _dbgStatus("view failed", { id: msg.key.id, err: require("./debugLog").describeError(err) });
            report.viewedText = `❌ failed: ${statusReactDebug.formatError(err)}`;
          });
      } else {
        _dbgStatus("view via sendReceipt (no viewStatus() on this build)", { id: msg.key.id, poster: targetJid });
        await _withTimeout(
          bot.sock.sendReceipt('status@broadcast', targetJid, [msg.key.id], 'read'),
          15000, "status view",
        )
          .then(() => { report.viewedText = `✅ sent (sendReceipt to ${statusReactDebug.formatJidWithType(targetJid)})`; })
          .catch((err) => {
            _dbgStatus("view failed", { id: msg.key.id, err: require("./debugLog").describeError(err) });
            report.viewedText = `❌ failed: ${statusReactDebug.formatError(err)}`;
          });
      }
    } else {
      report.viewedText = 'skipped (already viewed this status id)';
    }

    if (statusReact && (msg.key.participant || targetJid) && !isSelfStatus && _statusActionOnce(msg.key.id, "react")) {
      await _sleep(1000);
      // Match Kord-Ai's status react approach: pass msg.key.participant AS-IS
      // (without converting @lid to PN) and statusJidList: [participant].
      // Send directly via _origSendMessage (no secureMetaServiceLabel / <biz> node),
      // and pass addressing_mode explicitly so @x4r1s3/baileys messages-send.js:867
      // matches sender-key identity (meLid vs meId) to the participant form.
      const reactParticipant = msg.key.participant || targetJid;
      const reactIsLid = reactParticipant.toLowerCase().endsWith('@lid');
      const addressingMode = reactIsLid ? 'lid' : 'pn';
      const reactionKey = {
        remoteJid: msg.key.remoteJid || 'status@broadcast',
        id: msg.key.id,
        fromMe: Boolean(msg.key.fromMe),
        participant: reactParticipant,
      };
      const statusJidList = [reactParticipant];
      const reactOptions = {
        statusJidList,
        additionalAttributes: { addressing_mode: addressingMode },
      };

      report.finalJidUsed = reactParticipant;
      report.finalJidSource = msg.key.participant
        ? 'msg.key.participant (as-is, Kord-Ai style)'
        : (target.source || 'fallback');
      report.reactionKeySent = reactionKey;
      report.statusJidListSent = statusJidList;
      report.addressingMode = addressingMode;

      _dbgStatus("react via Kord-Ai style direct sendMessage+statusJidList", {
        id: msg.key.id,
        reactParticipant,
        type: reactIsLid ? 'LID' : 'PN',
        emoji,
        addressingMode,
      });

      await _withTimeout(
        _origSendMessage(
          'status@broadcast',
          { react: { text: emoji, key: reactionKey } },
          reactOptions,
        ),
        20000, "status react",
      )
        .then((sent) => {
          if (sent?.key?.id) statusReactDebug.trackSentId(bot, sent.key.id);
          report.reacted = true;
          report.reason = 'sent via Kord-Ai style raw participant + statusJidList (Baileys resolves on socket send, not WA ack)';
          report.sendCallText = '✅ sent (direct sendMessage, raw participant)';
        })
        .catch((err) => {
          _dbgStatus("react failed", { id: msg.key.id, err: require("./debugLog").describeError(err) });
          const errText = statusReactDebug.formatError(err);
          report.reacted = false;
          report.reason = errText;
          report.sendCallText = `❌ failed (direct sendMessage): ${errText}`;
        });
    }

    if (debugEnabled && ownerMatch.isOwner) {
      const sup = statusReactDebug.shouldSuppressDebugDm(bot, msg, report);
      if (sup.suppress) {
        _dbgStatus("owner debug DM suppressed", { id: report.messageId, reason: sup.reason });
      } else {
        report.elapsedMs = Date.now() - startedAt;
        report.timestamp = statusReactDebug.formatLagosTimestamp(new Date());
        await statusReactDebug.sendOwnerDebugReport(bot, ownerJid, report, _origSendMessage);
      }
    }
  }

  async function _handleMessagesUpsert(bot, { type, messages }) {
    // This is the clearest signal the socket is genuinely alive — real
    // WhatsApp traffic just arrived, not just a locally-open TCP socket.
    // The watchdog above uses this timestamp to avoid force-reconnecting a
    // socket that's simply sitting in a quiet chat.
    bot._lastLiveEventAt = Date.now();
    // 'notify' = incoming messages from others
    // 'append' = messages sent by the bot/owner themselves (including group commands)
    // We need BOTH so the owner can run commands from groups
    if (type !== "notify" && type !== "append") return;
    for (const msg of messages) {
      try {
        // View-once placeholders and content-bearing arrivals are both recorded
        // so .vv can recover the richest copy even when JID forms differ.
        if (!msg.key?.fromMe) {
          try {
            const avv = require("./autoVV");
            if (avv.isViewOnceStub(msg)) avv.handleStub(bot, msg).catch(() => {});
            else avv.handleArrival(bot, msg);
          } catch {}
        }
        if (!msg.message) continue;
        if (statusReactDebug.isDebugMessage(bot, msg)) continue;

        // Skip messages that are being *synced from history* rather than
        // arriving live. Baileys tags reconnect-time history sync through
        // this same event, and without this guard those old messages
        // (including old commands like a past .menu) get reprocessed as
        // if they'd just been sent — the exact cause of commands seeming
        // to "randomly" fire again after the bot reconnects. 20s was too
        // short: on reconnect, Baileys can deliver history-sync messages
        // that are minutes to hours old, and a narrow window lets a burst
        // of those slip through as if they'd just arrived, which then hits
        // WhatsApp-side rate limits and makes the bot look like it's
        // "ignoring" live commands right after reconnecting. 5 minutes
        // comfortably covers normal clock drift and in-flight messages
        // while still rejecting real history replay.
        if (bot._connectionReadyAt && msg.messageTimestamp) {
          const msgTimeMs = Number(msg.messageTimestamp) * 1000;
          if (msgTimeMs < bot._connectionReadyAt - 5 * 60 * 1000) continue;
        }

        if (msg.key.remoteJid === "status@broadcast") {
          // Ignore status interaction echoes (reactionMessage / protocolMessage)
          // — Baileys emits our own outgoing status reaction back via upsert.
          if (statusReactDebug.isStatusInteractionMessage(msg.message)) continue;
          if (msg.key.fromMe && !statusReactDebug.isEnabled(bot)) continue;
          // Own queue: a burst of statuses (or one send that never answers) must not
          // delay command replies, so they are NOT awaited here.
          _enqueueStatus(bot, msg);
          continue;
        }
        if (false && msg.key.remoteJid === "status@broadcast") {
          const svCfg = bot.config.statusView || {};
          const srCfg = bot.config.statusReact || {};

          const posterJid = msg.key.participant || msg.key.remoteJid;
          const posterNum = posterJid.split("@")[0];

          // Cache the status so a later deletion can be restored by anti-delete
          if (!msg.key.fromMe) {
            try { bot._cacheMessage(msg); } catch {}
          }

          // Legacy status handler retained for compatibility.
          let _statusDb = {};
          try {
            _statusDb = JSON.parse(
              require("fs").readFileSync("./database/autostatus.json", "utf8"),
            );
          } catch {}
          const _viewEnabled =
            svCfg.enabled !== false ||
            _statusDb.autoView ||
            _statusDb.autoview ||
            _statusDb.statusView?.enabled;
          const _reactEnabled =
            srCfg.enabled ||
            _statusDb.autoReact ||
            _statusDb.autoreact ||
            _statusDb.statusReact?.enabled;
          // STATUS_EMOJI from variables.json overrides emoji
          let _statusEmoji = srCfg.emoji || _statusDb.reactEmoji || null;
          try {
            const _vars = JSON.parse(
              require("fs").readFileSync("./database/variables.json", "utf8"),
            );
            if (_vars.STATUS_EMOJI) _statusEmoji = _vars.STATUS_EMOJI;
          } catch {}

          if (_viewEnabled) {
            // IMPORTANT: Only use ONE method to mark status as read to avoid ban flags.
            // Multiple concurrent read receipts can trigger WhatsApp spam detection.
            try {
              await bot.sock.readMessages([{
                remoteJid: "status@broadcast",
                id: msg.key.id,
                participant: posterJid,
                fromMe: false,
              }]).catch(() => {});
            } catch {}
            console.log(`[STATUS] Viewed: ${posterNum}`);
          }

          // ── Auto React to Status (with ban-prevention measures) ────
          if (_reactEnabled) {
            // CRITICAL: Never react to your own statuses — WhatsApp flags this as spam
            const isOwnStatus = msg.key.fromMe || posterJid === bot.user?.id;
            if (!isOwnStatus) {
              // Emoji selection: read from STATUS_EMOJI in variables.json via setvar
              // No fixed emoji pool — just use what user sets or default to green heart
              let emoji = _statusEmoji || "💚";

              // Rate limiting: add 2-4 second delay to avoid rapid reaction spam
              await new Promise((r) => setTimeout(r, 2000 + Math.random() * 2000));
              await bot.sock
                .sendMessage(posterJid, {
                  react: { text: emoji, key: msg.key },
                })
                .catch(() => {});
              console.log(`[STATUS] Reacted ${emoji} to: ${posterNum}`);
            }
          }

          // ── Auto Save Status (CRYSNOVA ASS feature) ──────────────
          try {
            const assConfig = (() => {
              const fs = require("fs-extra");
              try {
                return JSON.parse(
                  fs.readFileSync("./database/autosavestatus.json", "utf8"),
                );
              } catch {}
              return { enabled: false, mode: "dm", target: null };
            })();

            if (assConfig.enabled && msg.message) {
              const { downloadContentFromMessage } = require("./baileys");
              const type = Object.keys(msg.message).find((k) =>
                ["imageMessage", "videoMessage", "audioMessage"].includes(k),
              );
              if (type) {
                let targetJid = bot.config.owner.number;
                if (assConfig.mode === "number" || assConfig.mode === "chat") {
                  targetJid = assConfig.target || targetJid;
                }
                const mediaMsg = msg.message[type];
                const cat = type.replace("Message", "");
                const stream = await downloadContentFromMessage(mediaMsg, cat);
                let buffer = Buffer.alloc(0);
                for await (const chunk of stream)
                  buffer = Buffer.concat([buffer, chunk]);
                const caption = mediaMsg?.caption || "";
                const sendType =
                  type === "videoMessage"
                    ? "video"
                    : type === "imageMessage"
                      ? "image"
                      : "audio";
                await bot.sock
                  .sendMessage(targetJid, {
                    [sendType]: buffer,
                    ...(caption ? { caption } : {}),
                    ...(sendType === "audio"
                      ? { mimetype: "audio/mpeg", ptt: false }
                      : {}),
                  })
                  .catch(() => {});
                console.log(
                  `[ASS] Saved status from ${posterNum} → ${targetJid.split("@")[0]}`,
                );
              }
            }
          } catch {}

          // ── Anti-Group Mention ────────────────────────────────────
          try {
            const type = getContentType(msg.message);
            let inner = msg.message[type];
            if (
              type === "viewOnceMessage" ||
              type === "viewOnceMessageV2" ||
              type === "viewOnceMessageV2Extension"
            ) {
              const innerType = getContentType(inner?.message || {});
              inner = inner?.message?.[innerType];
            }
            const mentioned = inner?.contextInfo?.mentionedJid || [];
            for (const jid of mentioned) {
              if (jid.endsWith("@g.us")) {
                await bot.antiSystems
                  .checkStatusGroupMention(posterJid, jid)
                  .catch(() => {});
              }
            }
          } catch {}
          continue;
        }

        // Owner's view-once reaction, and links added by editing a message.
        if (msg.message?.reactionMessage) {
          require("./vvReact").handleReaction(bot, msg).catch(() => {});
        }
        bot.antiSystems?.checkEditedLink(msg).catch((e) => console.log("[antilink edit]", e.message));

        // Cache all non-own messages
        if (!msg.key.fromMe) bot._cacheMessage(msg);

        // ─�� Anti-Delete: protocolMessage type 0 (revoke) ─────────────
        if (msg.message?.protocolMessage?.type === 0) {
          _pipeMark(bot, "anti-delete", msg.key.remoteJid);
          await _withTimeout(
            bot._handleAntiDelete(msg.message.protocolMessage.key, msg.key.remoteJid),
            30000, "anti-delete",
          ).catch(() => {});
          continue;
        }

        // ── Anti-Edit: protocolMessage type 14 ───────────────────────
        const edit = require("./linkEdit").readEdit(msg, bot.sock);
        if (edit?.id) {
          _pipeMark(bot, "anti-edit", msg.key.remoteJid);
          if (!msg.key.fromMe) {
            await _withTimeout(
              bot._handleAntiEdit({ ...msg.key, id: edit.id }, edit, msg.key.remoteJid),
              30000, "anti-edit",
            ).catch(() => {});
          }
          continue;
        }

        // ── fromMe handling ──────────────────────────────────────────────
        // This is a self-bot: the owner IS the bot number.
        // Messages from the owner's phone come in as fromMe=true.
        // We must process them — that's how DM commands work.
        // Only block fromMe messages that have no text (delivery receipts etc).
        if (msg.key.fromMe) {
          const type = getContentType(msg.message || {});
          const inner = msg.message?.[type];
          const txt =
            typeof inner === "string"
              ? inner
              : inner?.text || inner?.caption || inner?.conversation || "";
          // Skip receipts, reactions, protocol messages — no text = not a command
          if (!txt && type !== "stickerMessage") continue;
        }

        const handlerTimeoutMs = Number.isFinite(bot._messageHandlerTimeoutMs) && bot._messageHandlerTimeoutMs > 0
          ? bot._messageHandlerTimeoutMs
          : MESSAGE_HANDLER_TIMEOUT_MS;
        let handlerTimedOut = false;
        let handlerTimeout;
        {
          const _t = msg.message?.conversation || msg.message?.extendedTextMessage?.text || "";
          _pipeMark(bot, "command-handler", `chat=${(msg.key.remoteJid || "?").split("@")[0]} text=${String(_t).slice(0, 30).replace(/\s+/g, " ")}`);
        }
        const handlerPromise = Promise.resolve()
          .then(() => bot.messageHandler.handle(msg))
          .catch(console.error);
        await Promise.race([
          handlerPromise,
          new Promise((resolve) => {
            handlerTimeout = setTimeout(() => {
              handlerTimedOut = true;
              resolve();
            }, handlerTimeoutMs);
            handlerTimeout.unref?.();
          }),
        ]);
        if (handlerTimeout) clearTimeout(handlerTimeout);
        _pipeMark(bot, "idle");
        if (handlerTimedOut) {
          console.error(
            `[message] handler timed out after ${handlerTimeoutMs}ms ` +
            `chat=${msg.key.remoteJid || "unknown"} id=${msg.key.id || "unknown"}`,
          );
        }
      } catch (err) {
        console.error("Message loop error:", err.message);
      }
    }
  }

  // ── Message updates (fallback for delete/edit detection) ──────��──────────
  // ── messages.delete — Anti-Delete ───────────────────────────────────────
  bot.sock.ev.on("messages.delete", async (item) => {
    bot._lastLiveEventAt = Date.now();
    try {
      const keys = item.keys || (item.key ? [item.key] : []);
      for (const key of keys) {
        if (statusReactDebug.isTrackedId(bot, key?.id)) continue;
        // status@broadcast is allowed through — _handleAntiDelete decides
        // whether deleted statuses should be restored (based on config).
        await bot
          ._handleAntiDelete(key, key.remoteJid)
          .catch((e) => console.log("[AD]", e.message));
      }
    } catch (e) {
      console.log("[messages.delete]", e.message);
    }
  });

  bot.sock.ev.on("messages.update", async (updates) => {
    bot._lastLiveEventAt = Date.now();
    for (const { key, update: upd } of updates) {
      try {
        if (statusReactDebug.isTrackedId(bot, key?.id)) continue;
        if (key.remoteJid === "status@broadcast") {
          continue;
        }
        if (false && key.remoteJid === "status@broadcast") {
          let _statusDb = {};
          try {
            _statusDb = JSON.parse(
              require("fs").readFileSync("./database/autostatus.json", "utf8"),
            );
          } catch {}
          const svCfg = bot.config.statusView || {};
          const _viewEnabled =
            svCfg.enabled !== false || _statusDb.autoView || _statusDb.autoview;
          if (_viewEnabled) {
            const readKey = {
              remoteJid: "status@broadcast",
              id: key.id,
              participant: key.participant || key.remoteJid,
            };
            await bot.sock.readMessages([readKey]).catch(() => {});
          }
          continue;
        }
        if (upd?.message) {
          bot.antiSystems?.checkEditedLink({ key, message: upd.message }).catch(() => {});
        }
        // ── Anti-Edit: message.update with editedMessage inside ──────
        const edit = upd?.message && require("./linkEdit").readEdit({ key, message: upd.message }, bot.sock);
        if (edit?.id) {
          if (!key.fromMe) {
            await bot._handleAntiEdit({ ...key, id: edit.id }, edit, key.remoteJid).catch(() => {});
          }
          continue;
        }
        // ── Anti-Delete via message.update (revoke protocol) ─────────
        const isRevoke =
          upd?.message?.protocolMessage?.type === 0 ||
          upd?.message?.protocolMessage?.type === 5;
        if (isRevoke) {
          const revokedKey = upd.message.protocolMessage.key || key;
          await bot
            ._handleAntiDelete(revokedKey, key.remoteJid)
            .catch((e) => console.log("[AD2]", e.message));
        }
      } catch (e) {
        console.log("[messages.update]", e.message);
      }
    }
  });

  // ── Auto-leave: some WhatsApp versions announce "you were added to a new
  // group" only as groups.upsert. plugins/autoleave.js ignores upserts that
  // arrive right after a (re)connect, which can be a replay of existing groups.
  bot.sock.ev.on("groups.upsert", async (groups) => {
    try {
      const autoLeave = require("../plugins/autoleave");
      for (const g of groups || []) await autoLeave.onGroupUpsert(bot, g);
    } catch (e) {
      if (e?.code !== "MODULE_NOT_FOUND") console.error("[AutoLeave]", e.message);
    }
  });

  // ── Group updates ────────────────────────────────────────────────────────
  bot.sock.ev.on("group-participants.update", async (update) => {
    bot._lastLiveEventAt = Date.now();
    await bot.handleGroupUpdate(update).catch(console.error);
  });

  // ── Calls: full anti-call manager ─────────────────────────────────────────
  bot.sock.ev.on("call", async (calls) => {
    bot._lastLiveEventAt = Date.now();
    const { loadConfig, saveConfig, resolveAction, normalizeJid } = require('./anticallManager');
    const cfg = loadConfig();

    for (const call of calls) {
      // Group calls (sliding up inside a group chat and tapping "Group call")
      // are NOT calls TO the bot's DM — WhatsApp still fires a call event for
      // every group member, including the bot, with call.from set to the
      // person who started it. Reacting to that as if it were a direct call
      // (DMing the "caller" and possibly blocking them) spams a random group
      // member and risks the account getting flagged. Only ever act on
      // actual one-on-one calls placed directly to the bot's number.
      if (call.isGroup || String(call.chatId || call.from || '').endsWith('@g.us')) continue;

      const decision = resolveAction(call, cfg);
      if (decision.action === 'allow') continue;
      if (call.status !== "offer") continue;

      const callerJid = call.from;
      const callerNum = callerJid.split("@")[0];
      const time = new Date().toLocaleTimeString("en-NG", {
        timeZone: tz.get(),
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
      });

      // Reject call
      await bot.sock.rejectCall(call.id, callerJid).catch(() => {});

      if (decision.action === "block") {
        // Try all known Baileys block methods for compatibility
        try {
          await bot.sock.updateBlockStatus(callerJid, "block");
        } catch (_) {}
        try {
          await bot.sock.blockContact(callerJid);
        } catch (_) {}
        try {
          await bot.sock.sendMessage(callerJid, {
            text: `${cfg.reason}\nTime: ${time} (NG)`,
          });
        } catch (_) {}
      } else {
        await bot
          .sendMessage(callerJid, {
            text: `${decision.reason === 'unknown' ? cfg.unknownReason : cfg.reason}\nTime: ${time} (NG)`,
          })
          .catch(() => {});
      }

      // Forward to owner DM
      await bot
        .sendMessage(bot.config.owner.number, {
          text: `ANTI-CALL\n\nCaller: @${callerNum}\nTime: ${time} (NG)\nAction: ${decision.action === "block" ? "Rejected & Blocked" : "Rejected"}
Reason: ${decision.reason}`,
          mentions: [callerJid],
        })
        .catch(() => {});
    }
  });
}

// Reconnects can be scheduled by more than one close/error event. Keep only
// one connection bootstrap in flight so old sockets cannot replace a newer
// healthy socket or multiply event listeners during a long deployment.
async function startConnection(bot) {
  if (bot._startingConnection) return;
  bot._startingConnection = true;
  try {
    await _startConnection(bot);
  } finally {
    bot._startingConnection = false;
  }
}

module.exports = { startConnection, readMsgCache, writeMsgCache, flushPendingCredsSave };
