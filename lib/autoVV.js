'use strict';
/**
 * AutoVV — forwards every view-once message to the owner DM (or back to the
 * same chat) the moment it arrives. Ported from CODY's handleAutoVV.
 *
 * State: database/autovv.json   { _all?: bool, _mode?: 'dm'|'chat', [chatJid]: bool }
 * It only forwards a COPY; it never deletes the original (that is .antivv's job).
 */

const fs = require('fs');
const path = require('path');
const vo = require('./viewOnce');

const DB = path.join(process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..'), 'database', 'autovv.json');
// ASTRALENA keeps every watcher OFF until the owner opts in. Flip to true to
// get CODY's behaviour (ON everywhere unless a chat/_all is switched off).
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
  if (db[chat] === true) return true;
  if (db[chat] === false) return false;
  if (db._all === true) return true;
  if (db._all === false) return false;
  return DEFAULT_ENABLED;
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
 * Resolves true when something was forwarded.
 */
async function handleAutoVV(bot, m, msg) {
  let id;
  try {
    const chat = m?.chat || msg?.key?.remoteJid;
    if (!chat || msg?.key?.fromMe || !isEnabled(chat)) return false;
    // Judge only what the member sent, never the message they quoted.
    const own = vo.stripQuoted(msg?.message);
    if (!vo.isViewOnce(own)) return false;

    id = msg.key.id;
    const now = Date.now();
    for (const [k, at] of processed) if (now - at > DEDUPE_MS) processed.delete(k);
    if (id) { if (processed.has(id)) return false; processed.set(id, now); }

    // The store may hold a richer copy than this (possibly stripped) event.
    const stored = vo.recoverFromStore([chat, msg.key.remoteJid, m.chat], id);
    const envelope = vo.richestEnvelope([stored, msg]) || msg;
    const content = vo.unwrap(vo.stripQuoted(envelope.message));
    const found = vo.findMedia(content);
    const text = vo.findText(content);

    let media = null;
    if (found) {
      let env = envelope, f = found;
      if (!vo.isDownloadable(f.media)) {
        const resent = await vo.requestMissingMedia(bot.sock, { ...msg.key }, [chat, m.chat]);
        if (resent) { env = vo.richestEnvelope([resent, env]) || env; f = vo.findMedia(vo.unwrap(vo.stripQuoted(env.message))) || f; }
      }
      const dl = await vo.downloadEnvelope(bot.sock, env, f);
      if (dl.buffer) media = { type: f.key, media: f.media, buffer: dl.buffer };
    }
    if (!media && !text) { if (id) processed.delete(id); return false; }

    const mode = getMode();
    const target = mode === 'chat' ? chat : vo.ownerJid(bot);
    if (!target) return false;

    const sender = m.sender;
    let caption = '';
    if (mode === 'dm') {
      const lines = [];
      if (m.isGroup) {
        let name = 'Unknown Group';
        try { name = (await bot.sock.groupMetadata(chat))?.subject || name; } catch {}
        lines.push(`Group : ${name}`);
      }
      lines.push(`From  : @${String(sender || '').split('@')[0]}`);
      caption = vo.box('AUTOVV 👁️', 'View-once unlocked', ...lines);
    }

    if (media) {
      const payload = vo.buildMediaPayload(media.type, media.buffer, media.media, caption);
      if (!payload) return false;
      if (sender && mode === 'dm') payload.mentions = [sender];
      await bot.sendMessage(target, payload);
    } else {
      await bot.sendMessage(target, { text: caption ? `${caption}\n${text}` : text, ...(sender && mode === 'dm' ? { mentions: [sender] } : {}) });
    }
    // Only react when the copy goes back into the chat; DM mode stays silent.
    if (mode === 'chat') await bot.sock.sendMessage(chat, { react: { text: '👁️', key: msg.key } }).catch(() => {});
    return true;
  } catch (e) {
    console.error('[AUTOVV ERROR]', e?.message || e);
    if (id) processed.delete(id);
    return false;
  }
}

/**
 * Newer WhatsApp clients fan view-once out to linked devices as an empty
 * `key.isViewOnce` stub. Ask the phone for the real stanza while it is fresh.
 */
function requestEarlyResend(bot, stub) {
  const key = stub?.key;
  const sock = bot?.sock;
  if (!key?.id || !key?.remoteJid || typeof sock?.requestPlaceholderResend !== 'function') return false;
  if (!isEnabled(key.remoteJid)) return false;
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

module.exports = { DEFAULT_ENABLED, isEnabled, getMode, getAll, setChat, setAll, setMode, handleAutoVV, requestEarlyResend, _reset() { cache = null; processed.clear(); earlyAsked.clear(); } };
