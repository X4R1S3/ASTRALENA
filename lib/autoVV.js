'use strict';
/**
 * AutoVV — forwards every view-once message to the owner DM (or back to the
 * same chat) the moment it arrives.
 *
 * Caption: *AUTO DECRYPTED VIA ASTRALENA*
 *
 * State: database/autovv.json   { _all?: bool, _mode?: 'dm'|'chat', [chatJid]: bool }
 * It only forwards a COPY; it never deletes the original (that is .antivv's job).
 */

const fs = require('fs');
const path = require('path');
const vo = require('./viewOnce');
const _dl = require('./debugLog');
const dbg = _dl.make('VV');

const DB = path.join(process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..'), 'database', 'autovv.json');
// ASTRALENA keeps every watcher OFF until the owner opts in. Flip to true to
// make it ON everywhere unless a chat/_all is switched off.
const DEFAULT_ENABLED = false;
const DEDUPE_MS = 10 * 60 * 1000;

let cache = null, cacheAt = 0;
const processed = new Map();
const earlyAsked = new Map();

function read() {
  const now = Date.now();
  if (cache && now - cacheAt < 3000) return cache;
  try { cache = JSON.parse(fs.readFileSync(DB, 'utf8')) || {}; } catch { cache = {}; }
  cacheAt = now;
  return cache;
}
function write(db) {
  fs.mkdirSync(path.dirname(DB), { recursive: true });
  fs.writeFileSync(DB, JSON.stringify(db, null, 2));
  cache = db; cacheAt = Date.now();
}

/** Per-chat entry wins, otherwise the global `_all` flag, otherwise the default. */
function isEnabled(chat) {
  const db = read();
  if (getGroupMode() && String(chat).endsWith('@g.us')) return true;
  if (db[chat] === true) return true;
  if (db[chat] === false) return false;
  if (db._gc === 'off' && String(chat).endsWith('@g.us')) return false;
  if (db._all === true) return true;
  if (db._all === false) return false;
  return DEFAULT_ENABLED;
}
// `.autovv -gc dm|chat`: every group, with its own destination.
const getGroupMode = () => (['dm', 'chat'].includes(read()._gc) ? read()._gc : null);
function setGroups(mode) {
  const db = { ...read() };
  delete db._gc;
  if (mode === 'dm' || mode === 'chat') db._gc = mode;
  else for (const key of Object.keys(db)) if (key.endsWith('@g.us')) delete db[key];
  if (mode === 'off') db._gc = 'off';
  write(db);
}
const getMode = () => (read()._mode === 'chat' ? 'chat' : 'dm');
const getAll = () => (read()._all === undefined ? DEFAULT_ENABLED : read()._all === true);
function setChat(chat, on) { const db = { ...read() }; db[chat] = !!on; write(db); }
function setAll(on) {
  // Also clears per-chat overrides so "on all"/"off all" really means all.
  const db = {};
  for (const [k, v] of Object.entries(read())) if (k.startsWith('_')) db[k] = v;
  db._all = !!on; write(db);
}
function setMode(mode) { if (mode === 'dm' || mode === 'chat') write({ ...read(), _mode: mode }); }

/**
 * Called from messageHandler.handle() for every incoming message.
 * Same as Scotty_C's auto anti-view-once: detect the view-once, download it with
 * downloadContentFromMessage and send it with the AUTO caption.
 * Resolves true when something was forwarded.
 */
async function handleAutoVV(bot, m, msg) {
  let id;
  try {
    const chat = m?.chat || msg?.key?.remoteJid;
    if (!chat || msg?.key?.fromMe) return false;
    if (!isEnabled(chat)) {
      if (vo.extractViewOnce(msg?.message)) dbg('autovv skipped: switched OFF for this chat', { chat: _dl.maskJid(chat), hint: 'use .autovv on / .autovv on all' });
      return false;
    }
    // Only what the member SENT (a reply that quotes a view-once is not one).
    const found = vo.extractViewOnce(msg?.message);
    if (!found) return false;

    id = msg.key.id;
    const now = Date.now();
    for (const [k, at] of processed) if (now - at > DEDUPE_MS) processed.delete(k);
    if (id) { if (processed.has(id)) return false; processed.set(id, now); }

    const mode = (chat.endsWith('@g.us') && getGroupMode()) || getMode();
    const target = mode === 'chat' ? chat : vo.ownerJid(bot);
    if (!target) { if (id) processed.delete(id); return false; }

    const buf = await vo.download(found);
    dbg('autovv result', { id, type: found.type, bytes: buf ? buf.length : 'text', mode });
    // 'chat' = resend into the same chat/group (quoting the original); 'dm' = owner's DM only
    await vo.sendUnlocked(bot, target, found, buf, vo.CAPTION_AUTO, mode === 'chat' ? { quoted: msg } : undefined);
    return true;
  } catch (e) {
    console.error('[AUTOVV ERROR]', e?.message || e);
    if (id) processed.delete(id);
    return false;
  }
}

// Ids of view-once placeholders antivv already judged, so the real message that
// follows the phone's resend is not punished a second time.
const stubHandled = new Map();
const stubRunning = new Set();
const wasStubHandled = id => !!id && stubHandled.has(id);

/**
 * Newer WhatsApp clients deliver a view-once to linked devices as an empty
 * `key.isViewOnce` placeholder. Ask the phone for the real message right away
 * (whether or not autovv is on, so .vv can find it later in the store).
 */
function requestEarlyResend(bot, stub) {
  const key = stub?.key;
  const sock = bot?.sock;
  if (!key?.id || !key?.remoteJid || typeof sock?.requestPlaceholderResend !== 'function') return false;
  const now = Date.now();
  for (const [k, at] of earlyAsked) if (now - at > DEDUPE_MS) earlyAsked.delete(k);
  if (earlyAsked.has(key.id)) return false;
  earlyAsked.set(key.id, now);
  const resendKey = {
    remoteJid: key.remoteJid, id: key.id, fromMe: Boolean(key.fromMe),
    ...(key.participant ? { participant: key.participant } : {}),
  };
  Promise.resolve()
    .then(() => sock.requestPlaceholderResend(resendKey, { key: resendKey, messageTimestamp: stub.messageTimestamp }))
    .catch(e => console.warn('[VV EARLY RESEND]', e?.message || e));
  return true;
}

/**
 * A view-once that arrived with content. The copy itself is cached by the socket's
 * messages.upsert listener (lib/viewOnce.js#remember); here, if WhatsApp already
 * stripped its media key, ask the phone for the real one.
 */
function handleArrival(bot, msg) {
  const found = msg?.message ? vo.extractViewOnce(msg.message) : null;
  if (!found) return false;
  dbg('view-once ARRIVED with content', {
    id: msg.key?.id, chat: _dl.maskJid(msg.key?.remoteJid), type: found.type,
    mediaKey: found.type === 'text' ? 'n/a' : vo.hasKey(found.media),
    note: found.type === 'text' || vo.hasKey(found.media) ? 'full copy kept' : 'NO media key - asking phone for the original',
  });
  if (found.type !== 'text' && !vo.hasKey(found.media)) requestEarlyResend(bot, msg);
  return true;
}

/**
 * A view-once placeholder: no content at all. A fork that does not set the
 * flag still leaves a content-less message with no stub type.
 */
const isViewOnceStub = msg => !!msg && !msg.message && !msg.key?.fromMe &&
  (msg.key?.isViewOnce === true || !msg.messageStubType);

/**
 * Everything that has to happen for a view-once placeholder (a message with no
 * content): ask the phone for the real one, and let antivv act on it. The
 * placeholder is a view-once by definition even though it carries no media.
 */
async function handleStub(bot, stub) {
  const id = stub?.key?.id;
  try {
    dbg('view-once PLACEHOLDER arrived (no content)', { id, chat: _dl.maskJid(stub?.key?.remoteJid), isViewOnceFlag: stub?.key?.isViewOnce === true, stubType: stub?.messageStubType ?? 'none' });
    requestEarlyResend(bot, stub);
    const chat = stub?.key?.remoteJid;
    // Anti-view-once only acts on a placeholder WhatsApp explicitly flagged as view-once.
    if (stub?.key?.isViewOnce !== true) return false;
    if (!chat || !String(chat).endsWith('@g.us') || !id || stubHandled.has(id) || stubRunning.has(id)) return false;
    stubRunning.add(id);
    const m = bot.messageHandler?.smsg({ ...stub, message: { viewOnceMessageV2: { message: {} } } });
    if (!m) return false;
    return await bot.antiSystems?.checkAll(m);
  } catch (e) {
    console.error('[VV STUB ERROR]', e?.message || e);
    return false;
  } finally {
    // Marked only AFTER antivv has judged the placeholder: from now on the real
    // message that follows the phone's resend is skipped by antivv (no double warn).
    if (id && stubRunning.delete(id)) {
      const now = Date.now();
      for (const [k, at] of stubHandled) if (now - at > DEDUPE_MS) stubHandled.delete(k);
      stubHandled.set(id, now);
    }
  }
}

module.exports = { getGroupMode, setGroups, DEFAULT_ENABLED, isEnabled, getMode, getAll, setChat, setAll, setMode, handleAutoVV, requestEarlyResend, handleStub, handleArrival, isViewOnceStub, wasStubHandled, _reset() { cache = null; processed.clear(); earlyAsked.clear(); stubHandled.clear(); stubRunning.clear(); } };
