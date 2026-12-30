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

const _dl = require('./debugLog');
const dbg = _dl.make('VV');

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

function walk(value, visitor, seen = new WeakSet(), depth = 0) {
  if (!value || typeof value !== 'object' || isBinary(value) || seen.has(value) || depth > 14) return false;
  seen.add(value);
  if (visitor(value)) return true;
  for (const child of Object.values(value)) if (walk(child, visitor, seen, depth + 1)) return true;
  return false;
}

function isViewOnce(value) {
  return walk(value, cur =>
    VIEW_ONCE_KEYS.some(k => cur[k]) ||
    cur.viewOnce === true ||
    cur.extendedTextMessage?.viewOnce === true);
}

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

const OUTER = ['ephemeralMessage', 'deviceSentMessage', 'documentWithCaptionMessage', 'editedMessage'];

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

const MAX_CACHE = 300, TTL = 24 * 60 * 60 * 1000;
const cache = new Map();

function remember(msg) {
  try {
    const id = msg?.key?.id; if (!id) return;
    const vo = extractViewOnce(msg.message);
    if (!vo) return;
    const had = cache.get(id);
    if (had && had.type !== 'text' && hasKey(had.media) && !hasKey(vo.media)) return;
    cache.delete(id);
    cache.set(id, { ...vo, t: Date.now() });
    const now = Date.now();
    for (const [k, v] of cache) if (now - v.t > TTL || cache.size > MAX_CACHE) cache.delete(k);
    dbg('view-once cached on arrival', { id, type: vo.type, mediaKey: vo.type === 'text' ? 'n/a' : hasKey(vo.media), chat: _dl.maskJid(msg.key?.remoteJid) });
  } catch {   }
}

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

function findQuoted(m) {
  const ctx = contextOf(m);
  if (!ctx?.quotedMessage && !ctx?.stanzaId) return { error: 'no-quote' };
  const cached = ctx.stanzaId && cache.get(ctx.stanzaId);
  dbg('.vv lookup', { stanzaId: ctx.stanzaId || 'none', cacheHit: !!cached, quotedKeys: ctx.quotedMessage ? Object.keys(ctx.quotedMessage).join(',') : '-' });
  if (cached) return { ...cached, ctx };
  const vo = ctx.quotedMessage && (extractViewOnce(ctx.quotedMessage) || extractViewOnce(ctx.quotedMessage, { requireFlag: false }));
  if (vo) return { ...vo, ctx };
  return { error: 'not-media', ctx };
}

async function download(vo) {
  if (vo.type === 'text') return null;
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

const note = (title, ...lines) => [`*${title}*`, ...lines].join('\n');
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
