/**
 * ============================================================
 *  ASTRALENA
 *  Built by X4R1S3 INNOVATIONS
 * ============================================================
 *  Project Name    : ASTRALENA
 *  Developer       : X4R1S3
 *  Copyright       : © 2026 X4R1S3 INNOVATIONS. All Rights Reserved.
 *
 *  NOTICE:
 *  This project is officially registered under X4R1S3 INNOVATIONS.
 *  Unauthorized copying, cloning, modification, redistribution,
 *  or commercial use of this source code, in whole or in part,
 *  is strictly prohibited without prior written permission
 *  from the developer.
 *
 *  By accessing or using this project, you agree to respect
 *  the intellectual property rights of X4R1S3 INNOVATIONS.
 * ============================================================
 */

'use strict';

const fs = require('fs');
const path = require('path');
const vo = require('./viewOnce');
const _dl = require('./debugLog');
const dbg = _dl.make('VV');

const DB = path.join(process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..'), 'database', 'autovv.json');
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
  const db = {};
  for (const [k, v] of Object.entries(read())) if (k.startsWith('_')) db[k] = v;
  db._all = !!on; write(db);
}
function setMode(mode) { if (mode === 'dm' || mode === 'chat') write({ ...read(), _mode: mode }); }

async function handleAutoVV(bot, m, msg) {
  let id;
  try {
    const chat = m?.chat || msg?.key?.remoteJid;
    if (!chat || msg?.key?.fromMe) return false;
    if (!isEnabled(chat)) {
      if (vo.extractViewOnce(msg?.message)) dbg('autovv skipped: switched OFF for this chat', { chat: _dl.maskJid(chat), hint: 'use .autovv on / .autovv on all' });
      return false;
    }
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
    await vo.sendUnlocked(bot, target, found, buf, vo.CAPTION_AUTO, mode === 'chat' ? { quoted: msg } : undefined);
    return true;
  } catch (e) {
    console.error('[AUTOVV ERROR]', e?.message || e);
    if (id) processed.delete(id);
    return false;
  }
}

const stubHandled = new Map();
const stubRunning = new Set();
const wasStubHandled = id => !!id && stubHandled.has(id);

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

const isViewOnceStub = msg => !!msg && !msg.message && !msg.key?.fromMe &&
  (msg.key?.isViewOnce === true || !msg.messageStubType);

async function handleStub(bot, stub) {
  const id = stub?.key?.id;
  try {
    dbg('view-once PLACEHOLDER arrived (no content)', { id, chat: _dl.maskJid(stub?.key?.remoteJid), isViewOnceFlag: stub?.key?.isViewOnce === true, stubType: stub?.messageStubType ?? 'none' });
    requestEarlyResend(bot, stub);
    const chat = stub?.key?.remoteJid;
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
    if (id && stubRunning.delete(id)) {
      const now = Date.now();
      for (const [k, at] of stubHandled) if (now - at > DEDUPE_MS) stubHandled.delete(k);
      stubHandled.set(id, now);
    }
  }
}

module.exports = { getGroupMode, setGroups, DEFAULT_ENABLED, isEnabled, getMode, getAll, setChat, setAll, setMode, handleAutoVV, requestEarlyResend, handleStub, handleArrival, isViewOnceStub, wasStubHandled, _reset() { cache = null; processed.clear(); earlyAsked.clear(); stubHandled.clear(); stubRunning.clear(); } };
