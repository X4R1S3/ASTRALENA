'use strict';
/**
 * View-once toolkit shared by .vv, .vvp, .autovv and .antivv.
 *
 * The unlock path is Scotty_C's (lib/viewonce.js), ported 1:1:
 *   1. every message is recorded the moment it ARRIVES (remember) — WhatsApp still
 *      includes the media key then; the quoted copy a reply carries has it stripped,
 *      which is why .vv used to fail;
 *   2. .vv looks the replied-to message up in that cache first (findQuoted) and only
 *      falls back to the quoted copy;
 *   3. the media is downloaded with downloadContentFromMessage (download) and sent
 *      back with payload().
 *
 * The detection helpers (isViewOnce / isViewOnceOwn / stripQuoted / unwrap) are used
 * by .antivv (lib/antiSystems.js) and lib/stickerAudio.js, and are unchanged.
 */

const _dl = require('./debugLog');
const dbg = _dl.make('VV');

// ── Captions (fixed wording) ────────────────────────────────────────────────
const CAPTION_VV = '*DECRYPTED VIA ASTRALENA*';
const CAPTION_AUTO = '*AUTO DECRYPTED VIA ASTRALENA*';

const VIEW_ONCE_KEYS = Object.freeze(['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension']);
const CONTAINER_KEYS = Object.freeze(['ephemeralMessage', 'deviceSentMessage', 'documentWithCaptionMessage', ...VIEW_ONCE_KEYS]);
const MEDIA_TYPES = Object.freeze([
  ['imageMessage', 'image'], ['videoMessage', 'video'], ['audioMessage', 'audio'],
  ['documentMessage', 'document'], ['stickerMessage', 'sticker'],
]);
const QUOTED_KEYS = new Set(['quotedMessage', 'quoted']);

const isBinary = v => Buffer.isBuffer(v) || ArrayBuffer.isView(v);

// ── Detection (used by .antivv) ─────────────────────────────────────────────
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

// ── Scotty_C core ───────────────────────────────────────────────────────────
const OUTER = ['ephemeralMessage', 'deviceSentMessage', 'documentWithCaptionMessage', 'editedMessage'];

// Peel outer wrappers; report whether a view-once wrapper was crossed.
function peel(content) {
  let wasVO = false;
  for (let i = 0; i < 8 && content; i++) {
    const vo = VIEW_ONCE_KEYS.find(k => content[k]?.message);
    if (vo) { content = content[vo].message; wasVO = true; continue; }
    const ou = OUTER.find(k => content[k]?.message);
    if (ou) { content = content[ou].message; continue; }
    break;
  }
  return { content, wasVO };
}

// -> { type: 'image'|'video'|'audio'|'text', media } or null
// A 'text' view-once is only recognised through a view-once wrapper or its own
// viewOnce flag (never a plain text, even when requireFlag is false).
function extractViewOnce(content, { requireFlag = true } = {}) {
  const { content: c, wasVO } = peel(content);
  if (!c) return null;
  for (const [key, type] of [['imageMessage', 'image'], ['videoMessage', 'video'], ['audioMessage', 'audio']]) {
    const media = c[key];
    if (!media) continue;
    if (!requireFlag || wasVO || media.viewOnce === true) return { type, media };
  }
  const tNode = c.extendedTextMessage;
  if (wasVO || tNode?.viewOnce === true) {
    const text = typeof c.conversation === 'string' ? c.conversation : tNode?.text;
    if (typeof text === 'string' && text.trim()) return { type: 'text', media: { text } };
  }
  return null;
}

function hasKey(media) {
  const k = media?.mediaKey;
  return !!(k && (k.byteLength || k.length || Object.keys(k).length));
}

// Cache of view-once media captured on arrival, keyed by stanza id.
// Module-level (not per socket) so it survives a reconnect.
const MAX_CACHE = 300, TTL = 24 * 60 * 60 * 1000;
const cache = new Map();

/** Record a message if it is a view-once. Call for EVERY message that arrives. */
function remember(msg) {
  try {
    const id = msg?.key?.id; if (!id) return;
    const vo = extractViewOnce(msg.message);
    if (!vo) return;
    // A stripped copy (no media key) never replaces one that still has the key.
    const had = cache.get(id);
    if (had && had.type !== 'text' && hasKey(had.media) && !hasKey(vo.media)) return;
    cache.delete(id);
    cache.set(id, { ...vo, t: Date.now() });
    const now = Date.now();
    for (const [k, v] of cache) if (now - v.t > TTL || cache.size > MAX_CACHE) cache.delete(k);
    dbg('view-once cached on arrival', { id, type: vo.type, mediaKey: vo.type === 'text' ? 'n/a' : hasKey(vo.media), chat: _dl.maskJid(msg.key?.remoteJid) });
  } catch { /* never break message handling */ }
}

// The contextInfo of the command message (the reply to the view-once).
function contextOf(m) {
  const direct = m?.contextInfo || m?.msg?.contextInfo;
  if (direct?.quotedMessage || direct?.stanzaId) return direct;
  const raw = m?._raw?.message || m?.message;
  const { content } = peel(raw || {});
  return content?.extendedTextMessage?.contextInfo
    || content?.[Object.keys(content || {})[0]]?.contextInfo
    || direct
    || null;
}

// Find the view-once media for a command that replied to it.
// -> { type, media, ctx } | { error: 'no-quote' | 'not-media', ctx? }
function findQuoted(m) {
  const ctx = contextOf(m);
  if (!ctx?.quotedMessage && !ctx?.stanzaId) return { error: 'no-quote' };
  const cached = ctx.stanzaId && cache.get(ctx.stanzaId);
  dbg('.vv lookup', { stanzaId: ctx.stanzaId || 'none', cacheHit: !!cached, quotedKeys: ctx.quotedMessage ? Object.keys(ctx.quotedMessage).join(',') : '-' });
  if (cached) return { ...cached, ctx };
  // fall back to the quoted copy WhatsApp attached; be lenient (flag may be stripped)
  const vo = ctx.quotedMessage && (extractViewOnce(ctx.quotedMessage) || extractViewOnce(ctx.quotedMessage, { requireFlag: false }));
  if (vo) return { ...vo, ctx };
  return { error: 'not-media', ctx };
}

async function download(vo) {
  if (vo.type === 'text') return null;            // text needs no download
  const { downloadContentFromMessage } = require('./baileys');
  const stream = await downloadContentFromMessage(vo.media, vo.type);
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  const buf = Buffer.concat(chunks);
  if (!buf.length) throw new Error('empty download (media expired or key missing)');
  dbg('download ok', { type: vo.type, bytes: buf.length });
  return buf;
}

function payload(vo, buf, caption) {
  if (vo.type === 'text') return { text: `${caption}\n\n${vo.media.text}` };
  if (vo.type === 'image') return { image: buf, caption };
  if (vo.type === 'video') return { video: buf, caption };
  return { audio: buf, mimetype: vo.media.mimetype || 'audio/ogg; codecs=opus', ptt: !!vo.media.ptt };
}

/**
 * Send the unlocked media to `target`. Voice notes cannot carry a caption, so —
 * like Scotty_C — the caption goes out as a text right after them.
 * `options` is the optional third argument of sendMessage ({ quoted }).
 *
 * Sends straight through bot.sock (as Scotty_C does) instead of bot.sendMessage:
 * the wrapper swallows send errors (so a failure looked like "nothing happened")
 * and re-fonts captions when a bot font is set, which would change the exact
 * caption wording.
 */
async function sendUnlocked(bot, target, vo, buf, caption, options) {
  const sock = bot.sock || bot;
  const sent = await sock.sendMessage(target, payload(vo, buf, caption), options);
  if (vo.type === 'audio') {
    const q = options?.quoted ? { quoted: (sent?.key && sent?.message) ? sent : options.quoted } : undefined;
    await sock.sendMessage(target, { text: caption }, q);
  }
  return sent;
}

function ownerJid(bot) {
  const raw = typeof bot.config?.owner === 'object' ? bot.config.owner.number : bot.config?.owner;
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits) return `${digits}@s.whatsapp.net`;
  const id = bot.sock?.user?.id;
  return id ? String(id).split(':')[0].split('@')[0] + '@s.whatsapp.net' : null;
}

// Plain WhatsApp text: a bold heading followed by the lines.
const note = (title, ...lines) => [`*${title}*`, ...lines].join('\n');
// Backward-compatible framed output used by existing commands.
const box = (title, ...lines) => `╭─❍ *${title}*\n${lines.map(l => `│ ${l}`).join('\n')}\n╰────────────────`;

function errorBox(title, err) {
  const why = String(err?.message || err || 'unknown').replace(/[\r\n\t]+/g, ' ').slice(0, 120);
  return note(title, '✘ Could not decrypt this view-once.', `Reason: ${why}`);
}

module.exports = {
  CAPTION_VV, CAPTION_AUTO,
  VIEW_ONCE_KEYS, CONTAINER_KEYS, MEDIA_TYPES,
  isViewOnce, isViewOnceOwn, stripQuoted, unwrap,
  extractViewOnce, remember, findQuoted, download, payload, sendUnlocked, hasKey,
  ownerJid, note, box, errorBox,
  _resetCache() { cache.clear(); },
};
