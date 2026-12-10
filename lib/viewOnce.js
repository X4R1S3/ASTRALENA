'use strict';
/**
 * View-once toolkit shared by .vv, .vvp, .autovv and .antivv.
 *
 * Built on ASTRALENA's lib/messageStore.js, the lib/baileys.js shim and bot.sock.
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
const _dl = require('./debugLog');
const dbg = _dl.make('VV');
/** What a media node holds, without printing any key material. */
const mediaInfo = media => ({
  mediaKey: !!(media?.mediaKey && (media.mediaKey.byteLength || media.mediaKey.length || Object.keys(media.mediaKey).length)),
  url: !!media?.url, directPath: !!media?.directPath, viewOnce: media?.viewOnce === true,
  mime: media?.mimetype || '-', size: media?.fileLength ? Number(media.fileLength) : '-',
});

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
  const found = [];
  const add = msg => { if (msg?.message) found.push(reviveBinary(msg)); };
  let store = null;
  try { store = require('./messageStore'); } catch { /* no store */ }
  if (store) {
    for (const jid of new Set((remoteJids || []).filter(Boolean))) {
      try { add(store.getMessage({ remoteJid: jid, id })); } catch { /* next */ }
    }
    // The same message can sit under another JID form (phone vs LID).
    try { for (const msg of store.findById?.(id) || []) add(msg); } catch { /* ignore */ }
  }
  let vaultHit = false;
  try { const v = require('./viewOnceVault').find(id); vaultHit = !!v; add(v); } catch { /* ignore */ }
  const best = richestEnvelope(found);
  dbg('store lookup', { id, copiesFound: found.length, vaultHit, bestScore: best ? mediaPayloadScore(unwrap(best.message || best)) : 0 });
  return best;
}

// ── Placeholder resend (ask the linked phone for the original stanza) ───────
const pendingResend = new Map();
const RESEND_DEDUPE_MS = 20_000;

/**
 * Resolves { envelope, reason }. `envelope` is the full message when the phone
 * sent it back; otherwise `reason` says why not:
 *   unsupported - this Baileys build has no requestPlaceholderResend
 *   busy        - another request for the same message is already running
 *   timeout     - the phone did not answer (offline, or the view-once was already opened)
 *   error       - the request itself failed (`detail` holds the message)
 */
async function requestMissingMedia(sock, key, remoteJids, timeoutMs = 15_000) {
  if (typeof sock?.requestPlaceholderResend !== 'function') { dbg('placeholder resend NOT available in this library'); return { envelope: null, reason: 'unsupported' }; }
  if (!key?.id || !key?.remoteJid) return { envelope: null, reason: 'error', detail: 'no message key' };
  const now = Date.now();
  for (const [id, at] of pendingResend) if (now - at > RESEND_DEDUPE_MS) pendingResend.delete(id);
  if (pendingResend.has(key.id)) return { envelope: null, reason: 'busy' };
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
    await sock.requestPlaceholderResend(resendKey, {
      key: resendKey,
      ...(key.messageTimestamp ? { messageTimestamp: key.messageTimestamp } : {}),
      ...(key.participant ? { participant: key.participant } : {}),
    });
    dbg('placeholder resend sent, waiting for the phone', { id: key.id, chat: _dl.maskJid(key.remoteJid), timeoutMs });
    const got = recover() || await response;
    dbg(got ? 'phone answered the resend' : 'phone did NOT answer the resend (timeout)', { id: key.id });
    return got ? { envelope: got, reason: 'ok' } : { envelope: null, reason: 'timeout' };
  } catch (e) {
    console.warn('[VV PLACEHOLDER RESEND]', e?.message || e);
    dbg('placeholder resend ERROR', { error: _dl.describeError(e) });
    return { envelope: null, reason: 'error', detail: String(e?.message || e).slice(0, 120) };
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
      if (buf?.length) { dbg('download ok (downloadMediaMessage)', { bytes: buf.length }); return { buffer: buf }; }
    } catch (e) { lastError = e; dbg('downloadMediaMessage FAILED', { error: _dl.describeError(e) }); }
  } else {
    dbg('downloadMediaMessage unavailable or envelope has no message', { fn: typeof baileys.downloadMediaMessage, hasMessage: !!envelope?.message });
  }
  if (typeof baileys.downloadContentFromMessage === 'function') {
    try {
      const stream = await baileys.downloadContentFromMessage(found.media, found.type.replace('Message', '').toLowerCase());
      const chunks = [];
      for await (const c of stream) chunks.push(Buffer.from(c));
      const buf = Buffer.concat(chunks);
      if (buf.length) { dbg('download ok (downloadContentFromMessage)', { bytes: buf.length }); return { buffer: buf }; }
    } catch (e) { lastError = e; dbg('downloadContentFromMessage FAILED', { error: _dl.describeError(e) }); }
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
  dbg('command run', { hasContext: !!ctx, hasQuotedMessage: !!quoted, stanzaId: ctx?.stanzaId || 'none', chat: _dl.maskJid(m.chat), quotedTopKeys: quoted ? Object.keys(quoted).join(',') : '-' });
  if (!quoted || !ctx?.stanzaId) return { error: 'noquote' };

  const quotedKey = {
    remoteJid: m.chat, id: ctx.stanzaId, fromMe: false,
    ...(ctx.participant ? { participant: ctx.participant } : {}),
  };
  const quotedEnvelope = { key: quotedKey, message: quoted };
  const jids = [m.chat, m.key?.remoteJid, m.key?.remoteJidAlt];
  let envelope = richestEnvelope([recoverFromStore(jids, quotedKey.id), quotedEnvelope]);
  let found = findMedia(unwrap(envelope.message));
  dbg('quoted media', { found: found ? found.key : 'none', ...(found ? mediaInfo(found.media) : {}), downloadable: found ? isDownloadable(found.media) : false, viewOnceFlag: isViewOnce(quoted), envelopeScore: mediaPayloadScore(unwrap(envelope.message)) });

  let resend = null;
  if (found && !isDownloadable(found.media)) {
    resend = await requestMissingMedia(sock, quotedKey, jids);
    if (resend.envelope) {
      envelope = richestEnvelope([resend.envelope, envelope]) || envelope;
      found = findMedia(unwrap(envelope.message));
    }
  }
  if (found) dbg('after resend', { downloadable: isDownloadable(found.media), resend: resend?.reason || 'not needed' });
  if (!found) {
    const text = findText(unwrap(envelope.message)) || findText(quoted);
    dbg('no media in quoted message', { hasText: !!text });
    return text ? { text } : { error: 'unsupported' };
  }
  const dl = await downloadEnvelope(sock, envelope, found);
  if (!dl.buffer) {
    dbg('RESULT: could not unlock', { resend: resend?.reason || 'not needed', downloadError: _dl.describeError(dl.error) });
    const reason = dl.error?.message ? String(dl.error.message).replace(/[\r\n\t]+/g, ' ').slice(0, 160) : '';
    return { error: 'nokey', reason, resend: resend?.reason || null, resendDetail: resend?.detail || '' };
  }
  dbg('RESULT: unlocked', { type: found.key, bytes: dl.buffer.length });
  return { type: found.key, media: found.media, buffer: dl.buffer };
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

const errorBox = r => {
  if (r.error === 'noquote') return note('VV', '✘ Reply to a view-once message.');
  if (r.error === 'unsupported') return note('VV', '✘ No supported text or media found.');
  const why = {
    unsupported: 'This WhatsApp library cannot ask your phone for a copy.',
    timeout: 'I asked your phone for the original but it did not send it back. Keep the phone online and run .vv right after the view-once arrives, before it is opened.',
    busy: 'Already asking your phone for this one. Try again in a few seconds.',
    error: `Asking your phone failed${r.resendDetail ? ` (${r.resendDetail})` : ''}.`,
  }[r.resend] || 'The quoted copy has no media key and the original was never saved.';
  let diag = '';
  try {
    const st = require('./viewOnceVault').stats;
    diag = `Seen since start: ${st.placeholders} placeholder(s), ${st.copies} full copy(ies).`;
  } catch { /* no stats */ }
  return note('VV', '✘ Could not unlock this view-once.', why, ...(r.reason ? [`Download said: ${r.reason}`] : []), ...(diag ? [diag] : []));
};

module.exports = {
  VIEW_ONCE_KEYS, CONTAINER_KEYS, MEDIA_TYPES,
  isViewOnce, isViewOnceOwn, stripQuoted, unwrap, findMedia, findText,
  mediaPayloadScore, isDownloadable, richestEnvelope, reviveBinary,
  recoverFromStore, requestMissingMedia, downloadEnvelope, buildMediaPayload,
  unlockQuoted, ownerJid, note, box, errorBox,
};
