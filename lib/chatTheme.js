'use strict';
/**
 * Chat customization toolkit: colour-scheme themes, solid-colour "bubble"
 * themes, custom wallpapers and animated wallpapers.
 *
 * Ported from CODY's Commands/Tools/chat-customization.js (+ wptest theme ids).
 * CODY runs on plogme, whose sendMessage() turns `{ chatTheme }` into a WhatsApp
 * protocol message. Astralena runs on @x4r1s3/baileys (like Scotty_C), which has
 * no such shortcut, so this module builds that protocol message itself
 * (ProtocolMessage.CHAT_THEME_SETTING) and relays it. Routes, tried in order:
 *   1. native  — the library itself understands `{ chatTheme }` (detected with a
 *      local, offline probe) -> sock.sendMessage(jid, { chatTheme }) exactly like CODY;
 *   2. proto   — the library's protobuf classes know ChatThemeSetting -> relay it;
 *   3. raw     — they do not -> encode the protobuf bytes by hand (field numbers
 *      from WhatsApp's proto) and relay those through a small encode hook;
 *   4. sendMessage fallback when there is no relayMessage at all.
 * `.themeprobe` (owner) shows which route this build takes.
 */

const _dl = require('./debugLog');
const dbg = _dl.make('THEME');

const THEME_IDS = Object.freeze({
  default: 'Default-Blue@Minimal',
  blue: 'Default-Blue@Minimal',
  'default-blue': 'Default-Blue@Minimal',
  'default-blue-minimal': 'Default-Blue@Minimal',
  'default-blue-tonal': 'Default-Blue@Tonal@Minimal',
  'blue-tonal': 'Default-Blue@Tonal@Minimal',
  emerald: 'Emerald@Minimal',
  'emerald-tonal': 'Emerald@Tonal@Minimal',
  pink: 'Pink@Minimal',
  red: 'Red@Minimal',
  'royal-blue': 'Royal-Blue@Minimal',
  royalblue: 'Royal-Blue@Minimal',
  purple: 'Tyrian-Purple@Minimal',
  'tyrian-purple': 'Tyrian-Purple@Minimal',
  green: 'WhatsApp-Green@Minimal',
  whatsapp: 'WhatsApp-Green@Minimal',
  'whatsapp-green': 'WhatsApp-Green@Minimal',
});

// Theme families from the WhatsApp Web chat-theme enum (.wallpaperids /
// .testwallpaper). On the wire each one is sent as `<family>@Tonal`.
const FAMILY_IDS = Object.freeze([
  'WhatsApp-Green', 'Pearl-Indigo', 'Tyrian-Purple', 'Sunset-Orange', 'Merino-Teal', 'Royal-Blue',
  'Dark-Cerulean', 'Charcoal-Green', 'Persian-Plum', 'Dune-Mono', 'Default-Blue', 'Default-Mono',
  'Sky-Blue', 'Brown', 'Cream', 'Emerald', 'Lemon', 'Lime', 'Pink', 'Red', 'Sunrise-Orange', 'Warm-Yellow',
]);

const p = (colorLight, colorDark, doodleColorLight, doodleColorDark) =>
  ({ colorLight, colorDark, doodleColorLight, doodleColorDark, isDoodleEnabled: true });

const BUBBLE_PRESETS = Object.freeze({
  default: p('#FFFFFFFF', '#FF101010', '#FFCCE8FF', 0xFF202020),
  light:   p('#FFFFFFFF', '#FF101010', '#FFCCE8FF', 0xFF202020),
  dark:    p('#FF162E24', '#FF04120D', '#FF24493A', '#FF234E3A'),
  blue:    p('#FFE3F2FD', '#FF0D47A1', '#FFBBDEFB', 0xFF1565C0),
  emerald: p('#FFE8F5E9', '#FF04120D', '#FFC8E6C9', '#FF234E3A'),
  pink:    p('#FFFCE4EC', '#FF4A102A', '#FFF8BBD0', 0xFF880E4F),
  purple:  p('#FFF3E5F5', '#FF311B42', '#FFE1BEE7', 0xFF4A148C),
  red:     p('#FFFFEBEE', '#FF4A1010', '#FFFFCDD2', 0xFFB71C1C),
  orange:  p('#FFFFF3E0', '#FFE65100', '#FFFFCC80', 0xFFEF6C00),
  yellow:  p('#FFFFFDE7', '#FFF57F17', '#FFFFF59D', 0xFFF9A825),
  lime:    p('#FFF1F8E9', '#FF33691E', '#FFDCEDC8', 0xFF558B2F),
  teal:    p('#FFE0F2F1', '#FF004D40', '#FFB2DFDB', 0xFF00695C),
  cyan:    p('#FFE0F7FA', '#FF006064', '#FFB2EBF2', 0xFF00838F),
  indigo:  p('#FFE8EAF6', '#FF1A237E', '#FFC5CAE9', 0xFF303F9F),
  brown:   p('#FFEFEBE9', '#FF3E2723', '#FFD7CCC8', 0xFF5D4037),
  gray:    p('#FFF5F5F5', '#FF212121', '#FFEEEEEE', 0xFF424242),
  black:   p('#FF303030', '#FF000000', '#FF616161', 0xFF101010),
  white:   p('#FFFFFFFF', '#FF424242', '#FFFFFFFF', 0xFF616161),
});

const MAX_WALLPAPER_BYTES = 10 * 1024 * 1024;

// ── Parsing ─────────────────────────────────────────────────────────────────
const normalizeChoice = v => String(v || '').trim().toLowerCase().replace(/^['"]|['"]$/g, '').replace(/[\s_]+/g, '-');

function resolveTheme(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  return THEME_IDS[normalizeChoice(raw)] || (raw.includes('@') ? raw : null);
}

function resolveBubble(value) {
  const n = normalizeChoice(value || 'default');
  return BUBBLE_PRESETS[n] ? { ...BUBBLE_PRESETS[n] } : null;
}

function parseBubbleCustomization(args = []) {
  const tokens = args.map(String);
  const presetToken = tokens.find(t => !t.includes('=') && !/^--(?:dark|light)$/i.test(t));
  const result = resolveBubble(presetToken || 'default');
  if (!result) return null;
  const keys = {
    light: 'colorLight', dark: 'colorDark', doodlelight: 'doodleColorLight', doodledark: 'doodleColorDark',
    colorlight: 'colorLight', colordark: 'colorDark',
  };
  for (const token of tokens.filter(t => t.includes('='))) {
    const [rawKey, ...rawValue] = token.split('=');
    const key = normalizeChoice(rawKey).replace(/-/g, '');
    const value = rawValue.join('=').trim();
    if (key === 'doodles' || key === 'doodle') {
      result.isDoodleEnabled = !['off', 'false', '0', 'no'].includes(value.toLowerCase());
    } else if (keys[key]) {
      result[keys[key]] = /^0x[0-9a-f]+$/i.test(value) ? Number(value) : value;
    }
  }
  const mode = tokens.find(t => /^--(?:dark|light)$/i.test(t));
  // Select the preset's own variant in both fields so WhatsApp visibly applies
  // the requested mode. Never borrow another colour family.
  if (mode && mode.toLowerCase() === '--dark') {
    result.colorLight = result.colorDark;
    result.doodleColorLight = result.doodleColorDark;
  } else if (mode && mode.toLowerCase() === '--light') {
    result.colorDark = result.colorLight;
    result.doodleColorDark = result.doodleColorLight;
  }
  return result;
}

const isTargetToken = value => {
  const t = String(value || '').trim();
  return /^https?:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+/i.test(t)
    || /^\d{5,24}@(g\.us|s\.whatsapp\.net|lid)$/i.test(t)
    || /^\d{5,24}$/.test(t);
};

/** Optional first argument: a JID / LID / phone number / group link to target. */
async function resolveChatTarget(sock, m, args = []) {
  const index = args.findIndex(isTargetToken);
  if (index < 0) return { target: m.chat, args: [...args], remote: false };
  const raw = String(args[index]).trim();
  let target = raw;
  const link = raw.match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/i);
  if (link) {
    if (typeof sock.groupGetInviteInfo !== 'function') throw new Error('This WhatsApp connection cannot resolve group links.');
    const info = await sock.groupGetInviteInfo(link[1]);
    target = info?.id || info?.gid || info?.jid;
  } else if (/^\d{5,24}$/.test(raw)) {
    target = `${raw}@s.whatsapp.net`;
  }
  if (!target || !/@/.test(target)) throw new Error('Invalid target JID, LID, or group link.');
  return { target, args: args.filter((_, i) => i !== index), remote: target !== m.chat };
}

/** Changing ANOTHER chat's look is owner/mod only; the current chat is open to all. */
function canTargetOthers(bot, m) {
  try {
    return !!(m.key?.fromMe || bot.permission?.isMod?.(m.sender, m._participantRaw));
  } catch { return false; }
}

/** resolveChatTarget + the owner/mod rule for targeting another chat. */
async function resolveAllowedTarget(bot, m, args) {
  const r = await resolveChatTarget(bot.sock, m, args);
  if (r.remote && !canTargetOthers(bot, m)) throw new Error('Only the owner can change the look of another chat.');
  return r;
}

const listThemes = () => [...new Set(Object.values(THEME_IDS))];
const listBubblePresets = () => Object.keys(BUBBLE_PRESETS);
const familyWireId = id => (String(id).includes('@') ? String(id) : `${id}@Tonal`);
const findFamily = value => FAMILY_IDS.find(id => id.toLowerCase() === String(value || '').toLowerCase()) || null;

const themePayload = colorSchemeId => ({ chatTheme: { colorSchemeId } });
const bubblePayload = solidColor => ({ chatTheme: { solidColor } });

// ── Sending ─────────────────────────────────────────────────────────────────
const argb = v => (typeof v === 'number' ? `#${(v >>> 0).toString(16).toUpperCase().padStart(8, '0')}` : v);

function loadProto() {
  try { return require('./baileys').proto || null; } catch { return null; }
}

function protoSupportsChatTheme(proto = loadProto()) {
  return !!(proto?.Message?.ChatThemeSetting?.fromObject &&
    proto?.Message?.ProtocolMessage?.Type?.CHAT_THEME_SETTING !== undefined);
}

/** Field names the library's own protobuf class declares ([] when it can't be inspected). */
function protoFields(proto, className) {
  try {
    const proto_ = proto?.Message?.[className]?.prototype;
    if (!proto_) return [];
    return Object.keys(proto_).filter(k => typeof proto_[k] !== 'function' && !k.startsWith('_'));
  } catch { return []; }
}

const toArgbNumber = v => {
  if (typeof v === 'number') return v >>> 0;
  const h = String(v ?? '').replace(/^#/, '');
  if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) return 0xFF000000 >>> 0;
  return (h.length === 6 ? (0xFF000000 | parseInt(h, 16)) : parseInt(h, 16)) >>> 0;
};

/**
 * `solidColor` in CODY's shape -> the fields THIS library's ChatSolidColorWallpaper
 * really has. Newer WAProto builds name them differently (e.g. numeric
 * backgroundLightArgb instead of the hex-string colorLight); fields the library
 * does not know are silently dropped by protobuf, which looked like "sent but
 * nothing changed". So we read the real field names and fill each one.
 */
function buildSolid(sc, proto) {
  const names = protoFields(proto, 'ChatSolidColorWallpaper');
  const doodleOn = sc.isDoodleEnabled !== false;
  if (!names.length) {                       // cannot inspect: classic string fields
    const solid = { colorLight: argb(sc.colorLight), colorDark: argb(sc.colorDark), isDoodleEnabled: doodleOn };
    const probe = proto?.Message?.ChatSolidColorWallpaper?.fromObject?.({ doodleColorLight: 'x' });
    if (probe && probe.doodleColorLight !== undefined) {
      if (sc.doodleColorLight !== undefined) solid.doodleColorLight = argb(sc.doodleColorLight);
      if (sc.doodleColorDark !== undefined) solid.doodleColorDark = argb(sc.doodleColorDark);
    }
    return solid;
  }
  const out = {};
  for (const name of names) {
    const n = name.toLowerCase();
    if (/doodle/.test(n) && /(enabled|enable|on)$/.test(n)) { out[name] = doodleOn; continue; }
    const doodle = /doodle/.test(n);
    const side = /light/.test(n) ? 'Light' : /dark/.test(n) ? 'Dark' : null;
    if (!side) continue;
    const src = doodle ? (sc['doodleColor' + side] ?? sc['colorDoodle' + side]) : sc['color' + side];
    if (src === undefined) continue;
    out[name] = /argb/.test(n) ? toArgbNumber(src) : argb(src);
  }
  return out;
}

/** `{ chatTheme }` (CODY shape) -> proto ChatThemeSetting fields. */
function toThemeSetting(chatTheme, proto) {
  const t = chatTheme || {};
  const s = { settingTimestampMs: Date.now() };
  if (t.colorSchemeId || t.chatThemeId) s.colorSchemeId = String(t.colorSchemeId || familyWireId(t.chatThemeId));
  if (t.clearTheme) s.clearTheme = true;
  if (t.defaultWallpaper) s.defaultWallpaper = { isDoodleEnabled: t.defaultWallpaper.isDoodleEnabled !== false };
  if (t.solidColor) s.solidColor = buildSolid(t.solidColor, proto);
  if (t.animatedWallpaper) {
    const w = t.animatedWallpaper;
    s.animatedWallpaper = { animatedWallpaperId: w.id || w.animatedWallpaperId, dimLevel: w.dimLevel ?? (w.opacity != null ? w.opacity / 100 : 0) };
  }
  if (t.customImage) s.customImage = t.customImage;
  return s;
}

// ── Hand-rolled protobuf (used only when the library's proto lacks ChatThemeSetting) ──
const RAW = Symbol('astralena.rawMessageBytes');

function varint(n) {
  let v = BigInt(n); const out = [];
  while (v > 0x7fn) { out.push(Number(v & 0x7fn) | 0x80); v >>= 7n; }
  out.push(Number(v));
  return Buffer.from(out);
}
const wireTag = (field, wire) => varint((field << 3) | wire);
const fVarint = (field, n) => Buffer.concat([wireTag(field, 0), varint(n)]);
const fBool = (field, on) => fVarint(field, on ? 1 : 0);
const fBytes = (field, buf) => Buffer.concat([wireTag(field, 2), varint(buf.length), Buffer.from(buf)]);
const fString = (field, str) => fBytes(field, Buffer.from(String(str), 'utf8'));
const fFloat = (field, n) => { const b = Buffer.alloc(4); b.writeFloatLE(Number(n) || 0); return Buffer.concat([wireTag(field, 5), b]); };

/** proto.Message.ChatThemeSetting (field numbers from WhatsApp's WAProto). */
function encodeThemeSetting(st) {
  const parts = [];
  if (st.settingTimestampMs != null) parts.push(fVarint(1, st.settingTimestampMs));
  if (st.clearTheme) parts.push(fBool(2, true));
  if (st.colorSchemeId) parts.push(fString(3, st.colorSchemeId));
  if (st.defaultWallpaper) parts.push(fBytes(10, fBool(1, st.defaultWallpaper.isDoodleEnabled !== false)));
  if (st.solidColor) {
    const sc = st.solidColor;
    parts.push(fBytes(11, Buffer.concat([
      fString(1, sc.colorLight), fString(2, sc.colorDark), fBool(3, sc.isDoodleEnabled !== false),
    ])));
  }
  if (st.stockImage) {
    const si = st.stockImage;
    parts.push(fBytes(12, Buffer.concat([
      fString(1, si.stockImageId), fFloat(2, si.dimLevel),
    ])));
  }
  if (st.customImage) {
    const ci = st.customImage;
    parts.push(fBytes(13, Buffer.concat([
      fString(1, ci.directPath), fBytes(2, ci.mediaKey), fBytes(3, ci.fileEncSha256), fBytes(4, ci.fileSha256), fFloat(5, ci.dimLevel),
    ])));
  }
  if (st.animatedWallpaper) {
    parts.push(fBytes(14, Buffer.concat([fString(1, st.animatedWallpaper.animatedWallpaperId), fFloat(2, st.animatedWallpaper.dimLevel)])));
  }
  return Buffer.concat(parts);
}

/** proto.Message { protocolMessage(12) { type(2) = 34, chatThemeSetting(30) } } */
function encodeThemeMessage(setting) {
  return fBytes(12, Buffer.concat([fVarint(2, 34), fBytes(30, encodeThemeSetting(setting))]));
}

const plainCopy = o => { const c = {}; for (const k of Object.keys(o)) c[k] = o[k]; return c; };

/** Teach proto.Message.encode to emit our pre-built bytes for marked messages. Idempotent. */
function installEncodeHook(proto) {
  const M = proto?.Message;
  if (!M || typeof M.encode !== 'function') throw new Error('This Baileys build cannot encode chat themes.');
  if (M.encode.__astralenaThemeHook) return;
  const orig = M.encode;
  const hook = function (message, writer) {
    if (message && message[RAW] && !writer) return { finish: () => message[RAW] };
    const inner = message?.deviceSentMessage?.message;
    if (inner && inner[RAW] && !writer) {
      // Copy sent to our own other devices: encode normally with an unmarked inner
      // message, then append the real inner message (protobuf merges repeated
      // embedded messages, so this completes the inner protocolMessage).
      const clean = { ...message, deviceSentMessage: { ...message.deviceSentMessage, message: plainCopy(inner) } };
      const bytes = Buffer.from(orig.call(this, clean).finish());
      return { finish: () => Buffer.concat([bytes, fBytes(31, fBytes(2, inner[RAW]))]) };
    }
    return orig.apply(this, arguments);
  };
  hook.__astralenaThemeHook = true;
  M.encode = hook;
}

// Does the library turn `{ chatTheme }` into a theme protocol message by itself?
// Checked offline with generateWAMessageContent (no network, nothing is sent).
let _nativeProbe;
async function nativeThemeSupported(force = false) {
  if (_nativeProbe !== undefined && !force) return _nativeProbe;
  let ok = false;
  try {
    const gen = require('./baileys').generateWAMessageContent;
    if (typeof gen === 'function') {
      const out = await gen({ chatTheme: { colorSchemeId: 'Probe@Minimal' } }, {});
      const pm = out?.protocolMessage;
      ok = !!(pm && pm.chatThemeSetting && pm.type !== undefined && pm.type !== null);
    }
  } catch { ok = false; }
  _nativeProbe = ok;
  return ok;
}

// Baileys 1.0.3 natively serializes colorSchemeId, solidColor and
// animatedWallpaper. Its native converter does not serialize wallpaper upload,
// stock/default wallpaper, or clear-theme fields, so those use protocol relay.
function nativeThemeSupportsPayload(chatTheme = {}) {
  const unsupported = ['clearTheme', 'defaultWallpaper', 'stockImage', 'customImage'];
  return !unsupported.some(key => chatTheme[key] != null)
    && Object.keys(chatTheme).some(key => ['colorSchemeId', 'chatThemeId', 'solidColor', 'animatedWallpaper'].includes(key));
}

/** Which route sendChatTheme would take on this build (for .themeprobe). */
async function themeRoute(sock) {
  const proto = loadProto();
  const native = await nativeThemeSupported(true);
  const hasRelay = typeof sock?.relayMessage === 'function';
  const protoOk = protoSupportsChatTheme(proto);
  const hasEncode = typeof proto?.Message?.encode === 'function';
  const route = native ? 'native' : (hasRelay && protoOk) ? 'proto' : (hasRelay && hasEncode) ? 'raw' : 'sendMessage';
  return {
    route, native, hasRelay, protoOk, hasEncode,
    library: require('./baileys').__libName || 'unknown',
    version: require('./baileys').__version || 'unknown',
    solidDoodleFields: protoFields(proto, 'ChatSolidColorWallpaper').some(n => /doodle.*(light|dark)/i.test(n)),
    themeFields: protoFields(proto, 'ChatThemeSetting'),
    solidFields: protoFields(proto, 'ChatSolidColorWallpaper'),
  };
}

async function sendChatTheme(sock, jid, chatTheme) {
  const proto = loadProto();
  const b = require('./baileys');

  // 1. native — same call CODY makes on plogme
  if (await nativeThemeSupported() && nativeThemeSupportsPayload(chatTheme)) {
    dbg('theme via native sendMessage({ chatTheme })', { jid: _dl.maskJid(jid), keys: Object.keys(chatTheme || {}).join(',') });
    // Baileys converts this to ProtocolMessage.CHAT_THEME_SETTING, but WhatsApp
    // only applies it when the outgoing stanza is marked as media. Without this
    // option sendMessage resolves successfully while the chat remains unchanged.
    return sock.sendMessage(jid, { chatTheme }, { additionalAttributes: { type: 'media' } });
  }

  if (typeof sock?.relayMessage !== 'function') {
    dbg('theme via sendMessage fallback (no relayMessage)', { jid: _dl.maskJid(jid) });
    return sock.sendMessage(jid, { chatTheme });
  }
  const setting = toThemeSetting(chatTheme, proto);
  if (Object.keys(setting).length <= 1) throw new Error('Nothing to apply: empty chat theme.');
  const gen = b.generateMessageIDV2 || b.generateMessageID;
  const messageId = gen ? gen(sock.user?.id) : undefined;
  // WhatsApp only applies CHAT_THEME_SETTING when the stanza is flagged type="media"
  // (the same flag every Baileys fork with chat themes sets). Without it the relay
  // succeeds but the chat never changes.
  const opts = { ...(messageId ? { messageId } : {}), additionalAttributes: { type: 'media' } };

  // 2. proto
  if (protoSupportsChatTheme(proto)) {
    const built = proto.Message.ChatThemeSetting.fromObject(setting);
    dbg('theme via library proto', { jid: _dl.maskJid(jid), setting: built });
    await sock.relayMessage(jid, {
      protocolMessage: {
        type: proto.Message.ProtocolMessage.Type.CHAT_THEME_SETTING,
        chatThemeSetting: built,
      },
    }, opts);
    return { id: messageId };
  }

  // 3. raw
  if (typeof proto?.Message?.encode === 'function') {
    dbg('theme via hand-encoded protobuf', { jid: _dl.maskJid(jid), setting });
    installEncodeHook(proto);
    const message = { protocolMessage: { type: 34 } };
    Object.defineProperty(message, RAW, { value: encodeThemeMessage(setting), enumerable: true });
    await sock.relayMessage(jid, message, opts);
    return { id: messageId };
  }

  dbg('theme via sendMessage fallback — no proto support found', { jid: _dl.maskJid(jid) });
  return sock.sendMessage(jid, { chatTheme });
}

// ── Wallpaper from an image ─────────────────────────────────────────────────
function assertPublicUrl(raw) {
  try { return require('./stickerAudio').assertPublicUrl(raw); }
  catch (e) { throw new Error(String(e?.message || e).replace(/^Audio URL/, 'Image URL')); }
}

async function fetchImage(url) {
  const u = assertPublicUrl(url);
  const res = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Image URL returned ${res.status}`);
  if (Number(res.headers.get('content-length') || 0) > MAX_WALLPAPER_BYTES) throw new Error('Image is too large');
  const buf = Buffer.from(await res.arrayBuffer());
  if (!buf.length) throw new Error('Image URL returned nothing');
  if (buf.length > MAX_WALLPAPER_BYTES) throw new Error('Image is too large');
  return buf;
}

const isImageMessage = q => Boolean(q?.message?.imageMessage || q?.mtype === 'imageMessage' || q?.type === 'image');

/** Explicit http(s) URL wins, otherwise the replied-to image. -> { url } | { buffer } | null */
async function getWallpaperSource(m, args = []) {
  const explicit = args.find(v => /^https?:\/\//i.test(String(v || '').trim()));
  if (explicit) return { url: explicit.trim() };
  const quoted = m?.quoted;
  if (!quoted || !isImageMessage(quoted)) return null;
  if (typeof quoted.download !== 'function') throw new Error('Reply to an image with a downloadable WhatsApp image.');
  const buffer = await quoted.download();
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new Error('The replied image could not be downloaded.');
  return { buffer };
}

function parseDimLevel(args = []) {
  const value = args.map(String).find(i => /^dim(?:level)?=/i.test(i));
  if (!value) return 0;
  const n = Number(value.split('=').slice(1).join('='));
  return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
}

/** Upload an image to WhatsApp and apply it as the chat wallpaper. */
// Upload as a real WhatsApp wallpaper ('chat-wallpaper-image'), the way the chat-theme
// forks do it. Returns null when this build cannot (then the image path is used).
async function uploadWallpaperMedia(sock, buffer) {
  const b = require('./baileys');
  if (typeof b.encryptedStream !== 'function' || typeof sock?.waUploadToServer !== 'function') return null;
  const fs = require('fs');
  let encFilePath;
  try {
    const enc = await b.encryptedStream(buffer, 'chat-wallpaper-image', { logger: sock.logger });
    encFilePath = enc.encFilePath;
    const up = await sock.waUploadToServer(encFilePath, {
      mediaType: 'chat-wallpaper-image',
      fileEncSha256B64: Buffer.from(enc.fileEncSha256).toString('base64'),
    });
    if (!up?.directPath) return null;
    return { directPath: up.directPath, mediaKey: enc.mediaKey, fileEncSha256: enc.fileEncSha256, fileSha256: enc.fileSha256 };
  } catch (e) {
    dbg('wallpaper-type upload not supported, using image upload', { why: String(e?.message || e).slice(0, 80) });
    return null;
  } finally {
    if (encFilePath) fs.promises.unlink(encFilePath).catch(() => {});
  }
}

async function setChatWallpaper(sock, jid, source, { dimLevel = 0 } = {}) {
  const b = require('./baileys');
  const buffer = source?.buffer || await fetchImage(source?.url);
  let media = await uploadWallpaperMedia(sock, buffer);
  if (!media) {
    if (typeof b.prepareWAMessageMedia !== 'function' || !sock?.waUploadToServer) {
      throw new Error('This WhatsApp connection cannot upload wallpapers.');
    }
    const prepared = await b.prepareWAMessageMedia({ image: buffer }, { upload: sock.waUploadToServer });
    const img = prepared?.imageMessage;
    if (!img?.directPath || !img.mediaKey) throw new Error('Wallpaper upload failed.');
    media = { directPath: img.directPath, mediaKey: img.mediaKey, fileEncSha256: img.fileEncSha256, fileSha256: img.fileSha256 };
  }
  return sendChatTheme(sock, jid, { customImage: { ...media, dimLevel } });
}

/**
 * WhatsApp only lets group admins change a group's theme. If the bot is not an admin
 * the send "succeeds" but nothing changes, so say so. Returns '' when fine / unknown.
 */
async function adminNote(sock, jid) {
  try {
    if (!String(jid).endsWith('@g.us') || typeof sock?.groupMetadata !== 'function') return '';
    const meta = await sock.groupMetadata(jid);
    const digits = v => String(v || '').split(':')[0].split('@')[0].replace(/\D/g, '');
    const mine = new Set([digits(sock.user?.id), digits(sock.user?.lid)].filter(Boolean));
    const me = (meta?.participants || []).find(p => [p.id, p.lid, p.phoneNumber, p.jid].some(v => mine.has(digits(v))));
    if (!me) return '';
    return me.admin ? '' : '\nNote: I am not an admin in this group, and WhatsApp only applies chat themes in a group when the bot is an admin.';
  } catch { return ''; }
}

module.exports = {
  THEME_IDS, FAMILY_IDS, BUBBLE_PRESETS,
  normalizeChoice, resolveTheme, resolveBubble, parseBubbleCustomization,
  isTargetToken, resolveChatTarget, canTargetOthers, resolveAllowedTarget,
  listThemes, listBubblePresets, familyWireId, findFamily,
  themePayload, bubblePayload,
  protoSupportsChatTheme, toThemeSetting, sendChatTheme, themeRoute, nativeThemeSupported, nativeThemeSupportsPayload, _resetProbe() { _nativeProbe = undefined; }, encodeThemeMessage, encodeThemeSetting,
  getWallpaperSource, parseDimLevel, setChatWallpaper, adminNote, protoFields, isImageMessage,
};
