'use strict';
/**
 * Sticker-audio ("saudio") toolkit: a sticker that plays a sound.
 *
 * Ported from CODY's src/Commands/Media/sa.js (+ sendMentionSaudio) and adapted
 * to ASTRALENA. Shared by `.saudio` and `.mention saudio`.
 *
 * WhatsApp carries the sound as `stickerMessage.audioMessage`. CODY's Baileys
 * fork exposes that as `sendMessage(jid, { sticker, stickerAudio })`; this
 * project's fork may not, so sendStickerAudio() builds the message itself when
 * the loaded proto knows the field and only falls back to the native
 * `stickerAudio` key when it does not.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');
const util = require('util');
const execFileAsync = util.promisify(execFile);
const vo = require('./viewOnce');

const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
const FETCH_TIMEOUT_MS = 20_000;

// Drafts are scoped to chat + sender so one user's `add` workflow can never
// consume another user's sticker or audio.
const drafts = new Map();

// ── ffmpeg ──────────────────────────────────────────────────────────────────
function ffmpegPath() {
  for (const mod of ['ffmpeg-static', '@ffmpeg-installer/ffmpeg']) {
    try {
      const m = require(mod);
      const p = typeof m === 'string' ? m : m?.path;
      if (p && fs.existsSync(p)) return p;
    } catch { /* try next */ }
  }
  return 'ffmpeg';
}
const ffmpeg = args => execFileAsync(ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-y', ...args], { maxBuffer: 16 * 1024 * 1024 });

const tempName = (prefix, stamp, ext) => path.join(os.tmpdir(), `${prefix}-${stamp}.${ext}`);
const unlinkQuiet = p => { try { fs.unlinkSync(p); } catch {} };
const newStamp = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

// ── Target inspection ───────────────────────────────────────────────────────
function mediaKind(target) {
  const qmsg = target?.message || {};
  const inner = vo.unwrap(qmsg) || qmsg;
  const type = String(target?.mtype || target?.type || target?.mimetype || '').toLowerCase();
  return {
    sticker: Boolean(inner.stickerMessage) || type.includes('sticker'),
    image: Boolean(inner.imageMessage) || type.includes('image'),
    video: Boolean(inner.videoMessage) || type.includes('video'),
    audio: Boolean(inner.audioMessage) || type.includes('audio'),
  };
}

const draftKey = m => `${m?.chat || 'unknown'}:${m?.sender || m?.participant || 'unknown'}`;

function saudioHelp(prefix = '.') {
  return [
    '╭─❍ *🔊 SAUDIO*',
    '│',
    `│ ${prefix}saudio add — reply to a sticker or audio`,
    `│ ${prefix}saudio push — send the saved sticker with audio`,
    `│ ${prefix}saudio <audio-url> — reply to a sticker/image`,
    `│ ${prefix}saudio — reply to a video to make a sticker with its sound`,
    '│',
    '│ Add one sticker and one audio, then use push.',
    '╰──────────────────',
  ].join('\n');
}

// ── Audio ───────────────────────────────────────────────────────────────────
const toDataUrl = buf => `data:audio/ogg;base64,${buf.toString('base64')}`;

async function encodeAudioBuffer(audioBuffer, stamp = newStamp(), extension = 'mpeg') {
  if (!audioBuffer?.length) throw new Error('Downloaded audio is empty');
  if (audioBuffer.subarray(0, 4).toString() === 'OggS') return { url: toDataUrl(audioBuffer) };
  const ext = String(extension).replace(/[^a-z0-9]/gi, '').slice(0, 5) || 'mpeg';
  const inPath = tempName('saudio-in', stamp, ext);
  const outPath = tempName('saudio-out', stamp, 'ogg');
  fs.writeFileSync(inPath, audioBuffer);
  try {
    await ffmpeg(['-i', inPath, '-c:a', 'libopus', '-b:a', '32k', '-ar', '48000', '-ac', '1', '-t', '3', outPath]);
    return { url: toDataUrl(fs.readFileSync(outPath)) };
  } finally { unlinkQuiet(inPath); unlinkQuiet(outPath); }
}

/** Plain http(s) only, no loopback/private hosts, size-capped. */
function assertPublicUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new Error('Invalid audio URL'); }
  if (!/^https?:$/.test(u.protocol)) throw new Error('Audio URL must be http(s)');
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.internal') ||
      /^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(h) ||
      h === '::1' || /^f[cd][0-9a-f]{2}:/.test(h) || /^fe80:/.test(h)) {
    throw new Error('Audio URL host is not allowed');
  }
  return u;
}

async function fetchAudio(audioUrl) {
  const url = assertPublicUrl(audioUrl);
  const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!res.ok) throw new Error(`Audio URL returned ${res.status}`);
  const len = Number(res.headers.get('content-length') || 0);
  if (len > MAX_AUDIO_BYTES) throw new Error('Audio file is too large');
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length) throw new Error('Audio URL returned nothing');
  if (buf.length > MAX_AUDIO_BYTES) throw new Error('Audio file is too large');
  return buf;
}

// ── Payload builder ─────────────────────────────────────────────────────────
async function createStickerAudioPayload(target, audioUrl = '') {
  if (!target) throw new Error('Reply to a video, sticker, or image');
  const kinds = mediaKind(target);
  if (!kinds.sticker && !kinds.image && !kinds.video) throw new Error('Reply to a video, sticker, or image');

  const rawBuffer = await target.download();
  if (!rawBuffer?.length) throw new Error('Download empty');

  let stickerBuffer, stickerAudio;
  const stamp = newStamp();

  if (kinds.video) {
    const inPath = tempName('saudio-vid', stamp, 'mp4');
    const webpPath = tempName('saudio-vid', stamp, 'webp');
    fs.writeFileSync(inPath, rawBuffer);
    try {
      // Same centred 512x512 crop as .sticker (no letterbox padding).
      await ffmpeg(['-i', inPath, '-t', '3', '-vf',
        'fps=12,scale=512:512:force_original_aspect_ratio=increase,crop=512:512:(iw-ow)/2:(ih-oh)/2,format=yuva420p',
        '-c:v', 'libwebp', '-lossless', '0', '-q:v', '70', '-loop', '0', '-an', webpPath]);
      stickerBuffer = fs.readFileSync(webpPath);

      if (audioUrl) {
        stickerAudio = await encodeAudioBuffer(await fetchAudio(audioUrl), stamp);
      } else {
        const oggPath = tempName('saudio-vid-sound', stamp, 'ogg');
        try {
          // Real WhatsApp audioMessage: keep it explicit mono 48 kHz Opus/Ogg.
          // Generic low-bitrate extraction renders the sticker but WhatsApp
          // rejects its sound.
          await ffmpeg(['-i', inPath, '-map', '0:a:0?', '-vn', '-sn', '-dn', '-map_metadata', '-1',
            '-c:a', 'libopus', '-application', 'audio', '-b:a', '64k', '-ar', '48000', '-ac', '1',
            '-frame_duration', '20', '-t', '3', '-f', 'ogg', oggPath]);
          const ogg = fs.existsSync(oggPath) ? fs.readFileSync(oggPath) : Buffer.alloc(0);
          if (!ogg.length || ogg.subarray(0, 4).toString() !== 'OggS') {
            throw new Error('That video has no sound to use. Add an audio URL: .saudio <url>');
          }
          stickerAudio = { url: toDataUrl(ogg) };
        } finally { unlinkQuiet(oggPath); }
      }
    } finally { unlinkQuiet(inPath); unlinkQuiet(webpPath); }
  } else {
    if (!audioUrl) throw new Error('Reply to a sticker/image with an audio URL, or use `.saudio add`');
    if (kinds.sticker) {
      stickerBuffer = rawBuffer;
    } else {
      const inPath = tempName('saudio-img', stamp, 'jpg');
      const outPath = tempName('saudio-img', stamp, 'webp');
      fs.writeFileSync(inPath, rawBuffer);
      try {
        await ffmpeg(['-i', inPath, '-vf', 'scale=512:512:force_original_aspect_ratio=increase,crop=512:512:(iw-ow)/2:(ih-oh)/2,format=yuva420p',
          '-c:v', 'libwebp', '-lossless', '0', '-q:v', '80', '-an', outPath]);
        stickerBuffer = fs.readFileSync(outPath);
      } finally { unlinkQuiet(inPath); unlinkQuiet(outPath); }
    }
    const audioBuffer = await fetchAudio(audioUrl);
    const ext = audioUrl.toLowerCase().split('?')[0].split('.').pop() || 'mpeg';
    stickerAudio = await encodeAudioBuffer(audioBuffer, stamp, ext);
  }
  return { stickerBuffer, stickerAudio };
}

async function addDraftMedia(m, target) {
  if (!target) throw new Error('Reply to a sticker or audio with `.saudio add`');
  const kinds = mediaKind(target);
  const buffer = await target.download();
  if (!buffer?.length) throw new Error('Downloaded media is empty');
  const key = draftKey(m);
  const draft = drafts.get(key) || {};
  if (kinds.sticker) draft.stickerBuffer = buffer;
  else if (kinds.audio) draft.stickerAudio = await encodeAudioBuffer(buffer, newStamp(), 'mpeg');
  else throw new Error('`.saudio add` only accepts a replied sticker or audio');
  drafts.set(key, draft);
  return draft;
}

// ── Sending ─────────────────────────────────────────────────────────────────
function protoSupportsStickerAudio() {
  try {
    const { proto } = require('./baileys');
    return !!proto?.Message?.StickerMessage?.fromObject({ audioMessage: { ptt: true } })?.audioMessage;
  } catch { return false; }
}

async function audioToBuffer(stickerAudio) {
  if (Buffer.isBuffer(stickerAudio)) return stickerAudio;
  const url = String(stickerAudio?.url || '');
  if (url.startsWith('data:')) return Buffer.from(url.split(',')[1] || '', 'base64');
  return fetchAudio(url);
}

/**
 * Send a sticker that plays `stickerAudio` ({url} | Buffer).
 * `sticker` may be a Buffer or a file path.
 */
async function sendStickerAudio(sock, jid, { sticker, stickerAudio }, options) {
  const stickerBuf = Buffer.isBuffer(sticker) ? sticker : await fs.promises.readFile(sticker);
  if (!stickerBuf.length) throw new Error('Sticker is empty');
  if (!stickerAudio) throw new Error('Sticker audio is missing');

  const b = require('./baileys');
  const canBuild = protoSupportsStickerAudio() && sock?.waUploadToServer &&
    typeof b.prepareWAMessageMedia === 'function' && typeof b.generateWAMessageFromContent === 'function' &&
    typeof sock.relayMessage === 'function';

  if (!canBuild) {
    // Native path (fork that understands `stickerAudio` itself).
    return sock.sendMessage(jid, { sticker: stickerBuf, stickerAudio }, options);
  }

  const upload = sock.waUploadToServer;
  const audioBuf = await audioToBuffer(stickerAudio);
  const [stickerPrep, audioPrep] = await Promise.all([
    b.prepareWAMessageMedia({ sticker: stickerBuf }, { upload }),
    b.prepareWAMessageMedia({ audio: audioBuf, ptt: true, mimetype: 'audio/ogg; codecs=opus' }, { upload }),
  ]);
  if (!stickerPrep?.stickerMessage || !audioPrep?.audioMessage) throw new Error('Upload failed');
  stickerPrep.stickerMessage.audioMessage = audioPrep.audioMessage;
  stickerPrep.stickerMessage.stickerSentTs = Date.now();

  const full = b.generateWAMessageFromContent(jid, { stickerMessage: stickerPrep.stickerMessage }, {
    userJid: sock.user?.id,
    ...(options?.quoted ? { quoted: options.quoted } : {}),
  });
  await sock.relayMessage(jid, full.message, { messageId: full.key.id });
  return full;
}

module.exports = {
  drafts, mediaKind, draftKey, saudioHelp, encodeAudioBuffer, assertPublicUrl, fetchAudio,
  createStickerAudioPayload, addDraftMedia, protoSupportsStickerAudio, sendStickerAudio,
};
