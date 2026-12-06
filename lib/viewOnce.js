'use strict';
/**
 * View-once toolkit shared by .vv, .vvp, .autovv and .antivv.
 *
 * Ported from CODY's Plugin/viewOnce.js + Commands/Converter/view-once.js and
 * adapted to ASTRALENA (lib/messageStore.js, lib/baileys.js shim, bot.sock).
 * Only node built-ins are required at load time, Baileys is resolved lazily.
 */

const VIEW_ONCE_KEYS = Object.freeze(['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension']);
const CONTAINER_KEYS = Object.freeze(['ephemeralMessage', 'deviceSentMessage', 'documentWithCaptionMessage', ...VIEW_ONCE_KEYS]);
const MEDIA_TYPES = Object.freeze([
  ['imageMessage', 'image'], ['videoMessage', 'video'], ['audioMessage', 'audio'],
  ['documentMessage', 'document'], ['stickerMessage', 'sticker'],
]);
const QUOTED_KEYS = new Set(['quotedMessage', 'quoted']);
const BINARY_FIELDS = new Set(['mediaKey', 'fileSha256', 'fileEncSha256', 'jpegThumbnail', 'thumbnail']);
const MEDIA_FIELDS = new Set(['url', 'directPath', 'mediaKey', 'fileSha256', 'fileEncSha256', 'fileLength', 'mimetype', 'mediaKeyTimestamp']);

const isBinary = v => Buffer.isBuffer(v) || ArrayBuffer.isView(v);

// ── Detection ───────────────────────────────────────────────────────────────
function walk(value, visitor, seen = new WeakSet(), depth = 0) {
  if (!value || typeof value !== 'object' || isBinary(value) || seen.has(value) || depth > 14) return false;
  seen.add(value);
  if (visitor(value)) return true;
  for (const child of Object.values(value)) if (walk(child, visitor, seen, depth + 1)) return true;
  return false;
}

/** True if the payload carries any view-once envelope/flag at any depth. */
function isViewOnce(value) {
  return walk(value, cur =>
    VIEW_ONCE_KEYS.some(k => cur[k]) ||
    cur.viewOnce === true ||
    cur.extendedTextMessage?.viewOnce === true);
}

/**
 * Drops quoted subtrees so replying to a view-once is never mistaken for
 * SENDING one. Binary fields (mediaKey...) are kept untouched.
 */
function stripQuoted(value, seen = new WeakSet()) {
  if (!value || typeof value !== 'object' || isBinary(value) || seen.has(value)) return value;
  seen.add(value);
  if (Array.isArray(value)) return value.map(v => stripQuoted(v, seen));
  const out = {};
  for (const [key, child] of Object.entries(value)) {
    if (QUOTED_KEYS.has(key)) continue;
    out[key] = stripQuoted(child, seen);
  }
  return out;
}

/** View-once check for ONLY what the member sent (quotes ignored). */
const isViewOnceOwn = message => isViewOnce(stripQuoted(message));

function unwrap(value) {
  let cur = value;
  for (let d = 0; cur && typeof cur === 'object' && d < 12; d++) {
    const key = CONTAINER_KEYS.find(k => cur[k]?.message);
    if (!key) break;
    cur = cur[key].message;
  }
  return cur;
}

function findMedia(value, seen = new WeakSet(), depth = 0) {
  if (!value || typeof value !== 'object' || isBinary(value) || seen.has(value) || depth > 14) return null;
  seen.add(value);
  for (const [key, type] of MEDIA_TYPES) if (value[key]) return { key, type, media: value[key] };
  for (const child of Object.values(value)) {
    const r = findMedia(child, seen, depth + 1);
    if (r) return r;
  }
  return null;
}

function findText(value, seen = new WeakSet(), depth = 0) {
  if (!value || typeof value !== 'object' || isBinary(value) || seen.has(value) || depth > 14) return '';
  seen.add(value);
  if (typeof value.conversation === 'string' && value.conversation.trim()) return value.conversation;
  if (typeof value.extendedTextMessage?.text === 'string' && value.extendedTextMessage.text.trim()) return value.extendedTextMessage.text;
  for (const [key, child] of Object.entries(value)) {
    if (key === 'contextInfo' || QUOTED_KEYS.has(key)) continue;
    const r = findText(child, seen, depth + 1);
    if (r) return r;
  }
  return '';
}

// ── Media completeness ──────────────────────────────────────────────────────
function mediaPayloadScore(value, seen = new WeakSet()) {
  if (!value || typeof value !== 'object' || isBinary(value) || seen.has(value)) return 0;
  seen.add(value);
  let score = 0;
  for (const [key, child] of Object.entries(value)) {
    if (MEDIA_FIELDS.has(key) && child !== undefined && child !== null) {
      const size = child?.byteLength || child?.length || 0;
      score += key === 'mediaKey' || key.endsWith('Sha256') ? (size ? 4 : 1) : 1;
    }
    score += mediaPayloadScore(child, seen);
  }
  return score;
}

/** A stripped quote is only {mimetype, viewOnce}; it can never be decrypted. */
function isDownloadable(media) {
  const key = media?.mediaKey;
  const hasKey = !!key && (key.byteLength || key.length || Object.keys(key).length);
  return !!(hasKey && (media.url || media.directPath));
}

function richestEnvelope(candidates) {
  let best = null, bestScore = -1;
  for (const c of candidates) {
    if (!c) continue;
    const s = mediaPayloadScore(unwrap(c.message || c));
    if (s > bestScore) { best = c; bestScore = s; }
  }
  return best;
}

/** messageStore persists to JSON, which mangles Buffers; rebuild them. */
function reviveBinary(value, field) {
  if (!value || typeof value !== 'object' || isBinary(value)) return value;
  if (value.__buf && typeof value.data === 'string') return Buffer.from(value.data, 'base64');
  if (value.type === 'Buffer' && Array.isArray(value.data)) return Buffer.from(value.data);
  if (Array.isArray(value)) return value.map(v => reviveBinary(v));
  const keys = Object.keys(value);
  if (field && BINARY_FIELDS.has(field) && keys.length && keys.every(k => /^\d+$/.test(k))) {
    return Buffer.from(keys.map(k => value[k]));
  }
  const out = {};
  for (const k of keys) out[k] = reviveBinary(value[k], k);
  return out;
}

// ── Store lookup ────────────────────────────────────────────────────────────
function recoverFromStore(remoteJids, id) {
  if (!id) return null;
  let store;
  try { store = require('./messageStore'); } catch { return null; }
  const found = [];
  for (const jid of new Set((remoteJids || []).filter(Boolean))) {
    try {
      const msg = store.getMessage({ remoteJid: jid, id });
      if (msg?.message) found.push(reviveBinary(msg));
    } catch {}
  }
  return richestEnvelope(found);
}

// ── Placeholder resend (ask the linked phone for the original stanza) ───────
const pendingResend = new Map();
const RESEND_DEDUPE_MS = 20_000;

async function requestMissingMedia(sock, key, remoteJids, timeoutMs = 15_000) {
  if (typeof sock?.requestPlaceholderResend !== 'function' || !key?.id || !key?.remoteJid) return null;
  const now = Date.now();
  for (const [id, at] of pendingResend) if (now - at > RESEND_DEDUPE_MS) pendingResend.delete(id);
  if (pendingResend.has(key.id)) return null;
  pendingResend.set(key.id, now);

  const usable = env => (env && isDownloadable(findMedia(unwrap(stripQuoted(env.message)))?.media)) ? env : null;
  const recover = () => usable(recoverFromStore(remoteJids, key.id));

  let resolveResponse, timer;
  const response = new Promise(r => { resolveResponse = r; });
  const onUpdate = payload => {
    for (const m of payload?.messages || (Array.isArray(payload) ? payload : [])) {
      if (m?.key?.id === key.id && usable(m)) return resolveResponse(m);
    }
    const hit = recover();
    if (hit) resolveResponse(hit);
  };
  sock.ev?.on?.('messages.upsert', onUpdate);
  sock.ev?.on?.('messages.update', onUpdate);
  timer = setTimeout(() => resolveResponse(null), timeoutMs);
  try {
    const resendKey = {
      remoteJid: key.remoteJid, id: key.id, fromMe: Boolean(key.fromMe),
      ...(key.participant ? { participant: key.participant } : {}),
    };
    await sock.requestPlaceholderResend(resendKey, { key: resendKey });
    return recover() || await response;
  } catch (e) {
    console.warn('[VV PLACEHOLDER RESEND]', e?.message || e);
    return null;
  } finally {
    clearTimeout(timer);
    pendingResend.delete(key.id);
    for (const ev of ['messages.upsert', 'messages.update']) {
      sock.ev?.off?.(ev, onUpdate);
      sock.ev?.removeListener?.(ev, onUpdate);
    }
  }
}

// ── Download ────────────────────────────────────────────────────────────────
const quietLogger = { level: 'silent', info() {}, warn() {}, error() {}, debug() {}, trace() {}, fatal() {}, child() { return quietLogger; } };

async function downloadEnvelope(sock, envelope, found) {
  const baileys = require('./baileys');
  let lastError = null;
  if (typeof baileys.downloadMediaMessage === 'function' && envelope?.message) {
    try {
      const buf = await baileys.downloadMediaMessage(envelope, 'buffer', {}, {
        logger: quietLogger,
        reuploadRequest: typeof sock?.updateMediaMessage === 'function' ? m => sock.updateMediaMessage(m) : undefined,
      });
      if (buf?.length) return { buffer: buf };
    } catch (e) { lastError = e; }
  }
  if (typeof baileys.downloadContentFromMessage === 'function') {
    try {
      const stream = await baileys.downloadContentFromMessage(found.media, found.type.replace('Message', '').toLowerCase());
      const chunks = [];
      for await (const c of stream) chunks.push(Buffer.from(c));
      const buf = Buffer.concat(chunks);
      if (buf.length) return { buffer: buf };
    } catch (e) { lastError = e; }
  }
  return { error: lastError };
}

function buildMediaPayload(type, buffer, media, caption) {
  switch (type) {
    case 'imageMessage': return { image: buffer, caption };
    case 'videoMessage': return { video: buffer, caption, gifPlayback: media?.gifPlayback || false };
    case 'audioMessage': return { audio: buffer, mimetype: media?.mimetype || 'audio/ogg; codecs=opus', ptt: media?.ptt !== undefined ? !!media.ptt : true };
    case 'documentMessage': return { document: buffer, mimetype: media?.mimetype || 'application/octet-stream', fileName: media?.fileName || 'view-once-file', caption };
    case 'stickerMessage': return { sticker: buffer };
    default: return null;
  }
}

/**
 * Resolve + download the view-once a command is replying to.
 * Returns { type, media, buffer } | { text } | { error: string }.
 */
async function unlockQuoted(bot, m) {
  const sock = bot.sock || bot;
  const ctx = m.contextInfo || m.msg?.contextInfo || m.message?.extendedTextMessage?.contextInfo;
  const quoted = ctx?.quotedMessage;
  if (!quoted || !ctx?.stanzaId) return { error: 'noquote' };

  const quotedKey = {
    remoteJid: m.chat, id: ctx.stanzaId, fromMe: false,
    ...(ctx.participant ? { participant: ctx.participant } : {}),
  };
  const quotedEnvelope = { key: quotedKey, message: quoted };
  const jids = [m.chat, m.key?.remoteJid, m.key?.remoteJidAlt];
  let envelope = richestEnvelope([recoverFromStore(jids, quotedKey.id), quotedEnvelope]);
  let found = findMedia(unwrap(envelope.message));

  if (found && !isDownloadable(found.media)) {
    const resent = await requestMissingMedia(sock, quotedKey, jids);
    if (resent) {
      envelope = richestEnvelope([resent, envelope]) || envelope;
      found = findMedia(unwrap(envelope.message));
    }
  }
  if (!found) {
    const text = findText(unwrap(envelope.message)) || findText(quoted);
    return text ? { text } : { error: 'unsupported' };
  }
  const dl = await downloadEnvelope(sock, envelope, found);
  if (!dl.buffer) {
    const reason = dl.error?.message ? String(dl.error.message).replace(/[\r\n\t]+/g, ' ').slice(0, 160) : '';
    return { error: 'nokey', reason };
  }
  return { type: found.key, media: found.media, buffer: dl.buffer };
}

function ownerJid(bot) {
  const raw = typeof bot.config?.owner === 'object' ? bot.config.owner.number : bot.config?.owner;
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits) return `${digits}@s.whatsapp.net`;
  const id = bot.sock?.user?.id;
  return id ? String(id).split(':')[0].split('@')[0] + '@s.whatsapp.net' : null;
}

const BOX_END = '╰────────────────';
const box = (title, ...lines) => `╭─❍ *${title}*\n${lines.map(l => `│ ${l}`).join('\n')}\n${BOX_END}`;

const errorBox = r => {
  if (r.error === 'noquote') return box('VV', '✘ Reply to a view-once message.');
  if (r.error === 'unsupported') return box('VV', '✘ No supported text or media found.');
  return box('VV', '✘ WhatsApp sent no media key with this view-once.',
    'The quoted copy is stripped and the store copy has none either.',
    ...(r.reason ? [`Reason: ${r.reason}`] : []),
    'Keep the linked phone online and retry while it is fresh.');
};

module.exports = {
  VIEW_ONCE_KEYS, CONTAINER_KEYS, MEDIA_TYPES,
  isViewOnce, isViewOnceOwn, stripQuoted, unwrap, findMedia, findText,
  mediaPayloadScore, isDownloadable, richestEnvelope, reviveBinary,
  recoverFromStore, requestMissingMedia, downloadEnvelope, buildMediaPayload,
  unlockQuoted, ownerJid, box, errorBox,
};
