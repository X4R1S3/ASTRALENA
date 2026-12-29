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
  light: p('#FFFFFFFF', '#FF101010', '#FFCCE8FF', 0xFF202020),
  dark: p('#FF162E24', '#FF04120D', '#FF24493A', '#FF234E3A'),
  blue: p('#FFE3F2FD', '#FF0D47A1', '#FFBBDEFB', 0xFF1565C0),
  emerald: p('#FFE8F5E9', '#FF04120D', '#FFC8E6C9', '#FF234E3A'),
  pink: p('#FFFCE4EC', '#FF4A102A', '#FFF8BBD0', 0xFF880E4F),
  purple: p('#FFF3E5F5', '#FF311B42', '#FFE1BEE7', 0xFF4A148C),
  red: p('#FFFFEBEE', '#FF4A1010', '#FFFFCDD2', 0xFFB71C1C),
  orange: p('#FFFFF3E0', '#FFE65100', '#FFFFCC80', 0xFFEF6C00),
  yellow: p('#FFFFFDE7', '#FFF57F17', '#FFFFF59D', 0xFFF9A825),
  lime: p('#FFF1F8E9', '#FF33691E', '#FFDCEDC8', 0xFF558B2F),
  teal: p('#FFE0F2F1', '#FF004D40', '#FFB2DFDB', 0xFF00695C),
  cyan: p('#FFE0F7FA', '#FF006064', '#FFB2EBF2', 0xFF00838F),
  indigo: p('#FFE8EAF6', '#FF1A237E', '#FFC5CAE9', 0xFF303F9F),
  brown: p('#FFEFEBE9', '#FF3E2723', '#FFD7CCC8', 0xFF5D4037),
  gray: p('#FFF5F5F5', '#FF212121', '#FFEEEEEE', 0xFF424242),
  black: p('#FF303030', '#FF000000', '#FF616161', 0xFF101010),
  white: p('#FFFFFFFF', '#FF424242', '#FFFFFFFF', 0xFF616161),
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
    const keys = Object.keys(proto_);
    const names = keys.length ? keys : Object.getOwnPropertyNames(proto_);
    return names.filter(k => k !== 'constructor' && k !== 'toJSON' && typeof proto_[k] !== 'function' && !k.startsWith('_'));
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
    const fFixed32 = (field, n) => { const b = Buffer.alloc(4); b.writeUInt32LE(toArgbNumber(n) >>> 0); return Buffer.concat([wireTag(field, 5), b]); };
    const solidParts = [
      fFixed32(1, sc.backgroundLightArgb ?? sc.colorLight),
      fFixed32(2, sc.backgroundDarkArgb ?? sc.colorDark ?? sc.backgroundLightArgb ?? sc.colorLight),
      fBool(3, sc.isDoodleEnabled !== false),
    ];
    const doodleLight = sc.doodleLightArgb ?? sc.doodleColorLight;
    const doodleDark = sc.doodleDarkArgb ?? sc.doodleColorDark;
    if (doodleLight !== undefined) solidParts.push(fFixed32(4, doodleLight));
    if (doodleDark !== undefined) solidParts.push(fFixed32(5, doodleDark));
    parts.push(fBytes(11, Buffer.concat(solidParts)));
  }
  if (st.customImage) {
    const ci = st.customImage;
    if (!ci.directPath || !ci.mediaKey || !ci.fileEncSha256 || !ci.fileSha256) {
      throw new Error('Incomplete wallpaper media metadata.');
    }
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

/** Teach proto.Message.encode (and fromObject) to preserve pre-built bytes for marked messages. Idempotent. */
function installEncodeHook(proto) {
  const M = proto?.Message;
  if (!M || typeof M.encode !== 'function') throw new Error('This Baileys build cannot encode chat themes.');
  if (typeof M.fromObject === 'function' && !M.fromObject.__astralenaThemeHook) {
    const origFromObject = M.fromObject;
    const fromObjHook = function (obj) {
      const out = origFromObject.apply(this, arguments);
      if (obj && obj[RAW] && out && typeof out === 'object' && !out[RAW]) {
        Object.defineProperty(out, RAW, { value: obj[RAW], enumerable: true });
      }
      return out;
    };
    fromObjHook.__astralenaThemeHook = true;
    M.fromObject = fromObjHook;
  }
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

/** Verify ChatThemeSetting.fromObject() actually kept the requested payload fields. */
function protoSettingComplete(setting, built) {
  if (!built || typeof built !== 'object') return false;
  if (setting.clearTheme && built.clearTheme !== true) return false;
  if (setting.colorSchemeId && built.colorSchemeId !== setting.colorSchemeId) return false;
  if (setting.defaultWallpaper && !built.defaultWallpaper) return false;
  if (setting.solidColor) {
    const sc = built.solidColor;
    if (!sc || typeof sc !== 'object') return false;
    const reqLight = setting.solidColor.backgroundLightArgb;
    const reqDark = setting.solidColor.backgroundDarkArgb;
    const hasLight = (sc.backgroundLightArgb !== undefined && (sc.backgroundLightArgb !== 0 || reqLight === 0))
      || (sc.colorLight !== undefined && sc.colorLight !== '');
    const hasDark = (sc.backgroundDarkArgb !== undefined && (sc.backgroundDarkArgb !== 0 || reqDark === 0))
      || (sc.colorDark !== undefined && sc.colorDark !== '');
    if (!hasLight && !hasDark) return false;
  }
  if (setting.customImage) {
    const ci = built.customImage;
    if (!ci?.directPath || !ci?.mediaKey || !ci?.fileEncSha256 || !ci?.fileSha256) return false;
  }
  if (setting.animatedWallpaper && !built.animatedWallpaper?.animatedWallpaperId) return false;
  return true;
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

/** Which route sendChatTheme would take on this build (for .themeprobe). */
async function themeRoute(sock) {
  const proto = loadProto();
  const native = await nativeThemeSupported(true);
  const hasRelay = typeof sock?.relayMessage === 'function';
  const protoOk = protoSupportsChatTheme(proto);
  const hasEncode = typeof proto?.Message?.encode === 'function';
  const route = (hasRelay && protoOk) ? 'proto' : (hasRelay && hasEncode) ? 'raw' : native ? 'native' : 'sendMessage';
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

  // Prefer the direct proto relay path BEFORE native sendMessage({ chatTheme }):
  // @x4r1s3/baileys's native handler omits settingTimestampMs, clearTheme,
  // defaultWallpaper, customImage, AND additionalAttributes: { type: 'media' }.
  const canRelay = typeof sock?.relayMessage === 'function';
  const setting = toThemeSetting(chatTheme, proto);
  if (canRelay && protoSupportsChatTheme(proto)) {
    if (Object.keys(setting).length <= 1) throw new Error('Nothing to apply: empty chat theme.');
    const gen = b.generateMessageIDV2 || b.generateMessageID;
    const messageId = gen ? gen(sock.user?.id) : undefined;
    const opts = { ...(messageId ? { messageId } : {}), additionalAttributes: { type: 'media' } };
    const built = proto.Message.ChatThemeSetting.fromObject(setting);
    if (protoSettingComplete(setting, built)) {
      dbg('theme via library proto', { jid: _dl.maskJid(jid), setting: built });
      await sock.relayMessage(jid, {
        protocolMessage: {
          type: proto.Message.ProtocolMessage.Type.CHAT_THEME_SETTING,
          chatThemeSetting: built,
        },
      }, opts);
      return { id: messageId };
    }
    dbg('library proto dropped theme fields, falling back to raw protobuf', { jid: _dl.maskJid(jid), keys: Object.keys(setting).join(',') });
  }

  // 2. raw protobuf fallback (fixed32 ARGB + doodle tint + type="media")
  if (canRelay && typeof proto?.Message?.encode === 'function') {
    if (Object.keys(setting).length <= 1) throw new Error('Nothing to apply: empty chat theme.');
    const rawSolid = chatTheme?.solidColor && setting.solidColor
      ? {
          ...setting.solidColor,
          ...(setting.solidColor.doodleLightArgb === undefined && setting.solidColor.doodleColorLight === undefined && chatTheme.solidColor.doodleColorLight !== undefined
            ? { doodleLightArgb: toArgbNumber(chatTheme.solidColor.doodleColorLight) } : {}),
          ...(setting.solidColor.doodleDarkArgb === undefined && setting.solidColor.doodleColorDark === undefined && chatTheme.solidColor.doodleColorDark !== undefined
            ? { doodleDarkArgb: toArgbNumber(chatTheme.solidColor.doodleColorDark) } : {}),
        }
      : setting.solidColor;
    const rawSetting = rawSolid !== setting.solidColor ? { ...setting, solidColor: rawSolid } : setting;
    const gen = b.generateMessageIDV2 || b.generateMessageID;
    const messageId = gen ? gen(sock.user?.id) : undefined;
    const opts = { ...(messageId ? { messageId } : {}), additionalAttributes: { type: 'media' } };
    dbg('theme via hand-encoded protobuf', { jid: _dl.maskJid(jid), setting: rawSetting });
    installEncodeHook(proto);
    const message = { protocolMessage: { type: 34 } };
    Object.defineProperty(message, RAW, { value: encodeThemeMessage(rawSetting), enumerable: true });
    await sock.relayMessage(jid, message, opts);
    return { id: messageId };
  }

  // 3. native fallback (only when relayMessage or proto is unavailable)
  if (await nativeThemeSupported()) {
    dbg('theme via native sendMessage({ chatTheme })', { jid: _dl.maskJid(jid), keys: Object.keys(chatTheme || {}).join(',') });
    return sock.sendMessage(jid, { chatTheme }, { additionalAttributes: { type: 'media' } });
  }

  dbg('theme via sendMessage fallback — no proto support found', { jid: _dl.maskJid(jid) });
  return sock.sendMessage(jid, { chatTheme }, { additionalAttributes: { type: 'media' } });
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
  let encFilePath, originalFilePath;
  try {
    const enc = await b.encryptedStream(buffer, 'chat-wallpaper-image', { logger: sock.logger });
    encFilePath = enc.encFilePath;
    originalFilePath = enc.originalFilePath;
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
    if (encFilePath) fs.promises.unlink(encFilePath).catch(() => { });
    if (originalFilePath) fs.promises.unlink(originalFilePath).catch(() => { });
  }
}

async function setChatWallpaper(sock, jid, source, { dimLevel = 0, prepare = true } = {}) {
  const b = require('./baileys');
  let buffer = Buffer.isBuffer(source) ? source : (source?.buffer || await fetchImage(source?.url));
  if (prepare) buffer = await prepareWallpaperImage(buffer);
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
  if (!media?.directPath || !media.mediaKey || !media.fileEncSha256 || !media.fileSha256) {
    throw new Error('Wallpaper upload returned incomplete media metadata.');
  }
  await sendChatTheme(sock, jid, { customImage: { ...media, dimLevel } });
  return buffer;
}

// ══ Vortex additions ════════════════════════════════════════════════════════
// Ported from vortex-mini's .settheme / .setwallpaper / .getwallpaper
// (vortexcore/automation/chatmanage.js). Vortex runs on a library with built-in
// setChatTheme / setChatThemeColor / setChatWallpaper helpers; here the same
// behaviour is built on sendChatTheme() above.

// Vortex's named colours (RGB; made opaque ARGB when used).
const VORTEX_COLORS = Object.freeze({
  pink: 'ff69b4', blue: '1e90ff', purple: '9b59b6', black: '121212', green: '2ecc71', red: 'e74c3c',
  yellow: 'f1c40f', orange: 'e67e22', white: 'f5f6fa', grey: '7f8c8d', gray: '7f8c8d', gold: 'd4af37',
  teal: '008080', cyan: '00ffff', magenta: 'ff00ff', lime: 'a3e635', navy: '000080', maroon: '800000',
  olive: '808000', brown: '8b5a2b',
});

// WhatsApp's built-in colour-scheme presets (the library's CHAT_THEMES).
const CHAT_THEMES = Object.freeze([
  'Default-Blue@Minimal', 'Default-Blue@Tonal@Minimal', 'Emerald@Minimal', 'Emerald@Tonal@Minimal',
  'Pink@Minimal', 'Red@Minimal', 'Royal-Blue@Minimal', 'Tyrian-Purple@Minimal', 'WhatsApp-Green@Minimal',
]);

const squash = v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Vortex's fuzzy name match: exact, then unique prefix, then unique contains, then first hit. */
function matchName(list, query) {
  const q = squash(query);
  if (!q) return null;
  const exact = list.find(x => squash(x) === q);
  if (exact) return exact;
  const starts = list.filter(x => squash(x).startsWith(q));
  if (starts.length === 1) return starts[0];
  const inc = list.filter(x => squash(x).includes(q));
  if (inc.length === 1) return inc[0];
  return starts[0] || inc[0] || null;
}

/** Colour name (Vortex table) or #RRGGBB / #AARRGGBB -> opaque ARGB number, else null. */
function colorToArgb(v) {
  if (v == null) return null;
  const raw = String(v).trim().toLowerCase().replace(/^#/, '');
  const hex = VORTEX_COLORS[raw] || raw;
  if (!/^[0-9a-f]{6}$|^[0-9a-f]{8}$/.test(hex)) return null;
  const n = parseInt(hex, 16);
  return hex.length === 6 ? ((n | 0xFF000000) >>> 0) : (n >>> 0);
}

const FLAT_RE = /^(nodoodle|no-doodle|plain|flat)$/i;

/**
 * Solid-colour spec from command words — understands BOTH worlds:
 *   Vortex:  pink | #ff69b4 | blue navy (light + dark) | pink nodoodle | gold ...
 *   CODY:    emerald | indigo | blue --dark | light=#... dark=#... doodle=off ...
 * `vortexFirst` decides who wins for names both know (pink, blue, red...):
 *   .settheme (Vortex) -> true,  .chattheme / .chatbubble (CODY) -> false.
 * -> { solidColor } | { error: 'dark' } | null (not a colour)
 */
function parseSolidSpec(words = [], { vortexFirst = false } = {}) {
  const tokens = words.map(String);
  const flat = tokens.some(t => FLAT_RE.test(t));
  const doodleOn = tokens.some(t => /^doodle$/i.test(t));
  const positional = tokens.filter(t => !t.includes('=') && !/^--(?:dark|light)$/i.test(t) && !FLAT_RE.test(t) && !/^doodle$/i.test(t));
  const first = positional[0];
  if (first === undefined) return null;
  const second = positional[1];

  const firstArgb = colorToArgb(first);
  const firstIsPreset = !!BUBBLE_PRESETS[normalizeChoice(first)];
  if (firstArgb !== null && (vortexFirst || !firstIsPreset || second !== undefined)) {
    let dark = firstArgb;
    if (second !== undefined) {
      dark = colorToArgb(second);
      if (dark === null) {                       // a CODY preset name works as the dark colour too
        const pre = BUBBLE_PRESETS[normalizeChoice(second)];
        dark = pre ? toArgbNumber(pre.colorDark) : null;
      }
      if (dark === null) return { error: 'dark' };
    }
    return { solidColor: { colorLight: argb(firstArgb), colorDark: argb(dark), isDoodleEnabled: !flat } };
  }

  const solid = parseBubbleCustomization(tokens);
  if (!solid) return null;
  if (flat) solid.isDoodleEnabled = false;
  else if (doodleOn) solid.isDoodleEnabled = true;
  return { solidColor: solid };
}

// Same wire call the Vortex library makes: setChatThemeColor / setChatTheme / clearChatTheme.
const setChatTheme = (sock, jid, colorSchemeId) => sendChatTheme(sock, jid, themePayload(colorSchemeId).chatTheme);
const setChatThemeColor = (sock, jid, { backgroundLightArgb, backgroundDarkArgb, colorLight, colorDark, isDoodleEnabled = true }) =>
  sendChatTheme(sock, jid, bubblePayload({
    colorLight: colorLight ?? argb(backgroundLightArgb), colorDark: colorDark ?? argb(backgroundDarkArgb ?? backgroundLightArgb), isDoodleEnabled,
  }).chatTheme);
const clearChatTheme = (sock, jid) => sendChatTheme(sock, jid, { clearTheme: true });

/**
 * Vortex's check: in a group where only admins may edit group info ("restrict"),
 * WhatsApp silently drops a theme/wallpaper from a non-admin bot.
 */
async function groupEditBlocked(sock, jid) {
  if (!jid || !String(jid).endsWith('@g.us')) return false;
  try {
    const meta = await sock.groupMetadata(jid);
    if (!meta?.restrict) return false;
    const digits = v => String(v || '').split('@')[0].split(':')[0];
    const mine = [sock.user?.id, sock.user?.lid].filter(Boolean).map(digits);
    const me = (meta.participants || []).find(x => mine.includes(digits(x.id)) || mine.includes(digits(x.lid)));
    return !me || (me.admin !== 'admin' && me.admin !== 'superadmin');
  } catch { return false; }
}
const GROUP_BLOCK_MESSAGE = 'WhatsApp will drop this in this group — only admins can edit group info here, and the bot is not an admin. Make the bot an admin, or set "Edit group info" to all participants, then try again.';

// ── Targets: @mention / reply / number -> a user's DM ────────────────────────
async function toPhoneJid(sock, jid) {
  const clean = String(jid || '').replace(/:\d+(?=@)/, '');
  if (!clean.endsWith('@lid')) return clean || null;
  try {
    const pn = await sock?.signalRepository?.lidMapping?.getPNForLID?.(clean);
    const digits = String(pn || '').replace(/\D/g, '');
    if (digits.length >= 7) return `${digits}@s.whatsapp.net`;
  } catch { }
  return null;
}

/** Person the command points at: first @mention, else the replied-to member (groups). */
function pointedUser(m, botJids = []) {
  const mine = new Set(botJids.map(v => String(v || '').split('@')[0].split(':')[0]).filter(Boolean));
  const ok = j => j && !mine.has(String(j).split('@')[0].split(':')[0]);
  const mention = (m?.mentions || []).find(ok);
  if (mention) return mention;
  const q = m?.quoted?.key?.participant;
  if (m?.isGroup && ok(q)) return q;
  return null;
}

// ── Wallpaper sources & preparation (Vortex) ─────────────────────────────────
const MAX_LINK_BYTES = 15 * 1024 * 1024;
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

function sniffImage(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf[0] === 0xFF && buf[1] === 0xD8 && buf[2] === 0xFF) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4E && buf[3] === 0x47) return 'image/png';
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return 'image/gif';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

async function fetchRaw(url, timeoutMs = 20000) {
  const res = await fetch(url, { headers: { 'User-Agent': BROWSER_UA }, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) return { buffer: null, status: res.status };
  if (Number(res.headers.get('content-length') || 0) > MAX_LINK_BYTES) return { buffer: null, status: res.status, tooBig: true };
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > MAX_LINK_BYTES) return { buffer: null, status: res.status, tooBig: true };
  return { buffer, status: res.status, contentType: (res.headers.get('content-type') || '').toLowerCase() };
}

/** Image from a link (Vortex rules: image/* or an octet-stream that sniffs as an image). */
async function fetchImageLink(url) {
  const safe = assertPublicUrl(url);
  let r;
  try { r = await fetchRaw(safe); } catch { return null; }
  if (!r?.buffer?.length) return null;
  const ct = r.contentType || '';
  if (ct.startsWith('image/')) return r.buffer;
  if (!ct || ct.includes('octet-stream') || ct.includes('binary')) return sniffImage(r.buffer) ? r.buffer : null;
  return null;
}

/** A member's profile picture. -> Buffer | 'none' (no picture) | null (failed) */
async function profilePictureBuffer(sock, jid) {
  const pn = await toPhoneJid(sock, jid);
  let missing = false;
  for (const candidate of [...new Set([pn, jid].filter(Boolean))]) {
    let url = null;
    try { url = await sock.profilePictureUrl(candidate, 'image'); }
    catch (e) {
      const code = e?.output?.statusCode, msg = String(e?.message || '').toLowerCase();
      if (code === 404 || code === 500 || msg.includes('not found') || msg.includes('item-not-found')) { missing = true; continue; }
      return null;
    }
    if (!url) { missing = true; continue; }
    try {
      const r = await fetchRaw(url, 30000);
      if (r?.buffer?.length) return r.buffer;
      if (r?.status === 404) { missing = true; continue; }
      return null;
    } catch { return null; }
  }
  return missing ? 'none' : null;
}

/** The image attached to / replied to by a command, with 3 download attempts. */
async function downloadCommandImage(m) {
  let download = null;
  const own = m?.msg?.mimetype && /image/.test(m?.type || m?.mtype || '') ? m.msg : (m?._raw?.message?.imageMessage || null);
  if (own) {
    download = async () => {
      const stream = await require('./baileys').downloadContentFromMessage(own, 'image');
      const chunks = []; for await (const c of stream) chunks.push(c);
      return Buffer.concat(chunks);
    };
  } else if (m?.quoted && isImageMessage(m.quoted) && typeof m.quoted.download === 'function') {
    download = () => m.quoted.download();
  }
  if (!download) return { present: false, buffer: null };
  for (let i = 0; i < 3; i++) {
    try { const b = await download(); if (Buffer.isBuffer(b) && b.length) return { present: true, buffer: b }; } catch { }
  }
  return { present: true, buffer: null };
}

/**
 * Vortex's wallpaper preparation: WhatsApp wallpapers are portrait, so a picture that is
 * not already ~9:16 is placed on a blurred, cover-cropped copy of itself (1080x1920).
 * Without sharp (or on a bad image) the original is used unchanged.
 */
async function prepareWallpaperImage(buffer) {
  try {
    const sharp = require('sharp');
    const W = 1080, H = 1920;
    const meta = await sharp(buffer).metadata();
    if (!meta.width || !meta.height) return buffer;
    if (Math.abs(meta.width / meta.height - W / H) < 0.05) return buffer;
    const bg = await sharp(buffer).resize(W, H, { fit: 'cover' }).blur(30).toBuffer();
    const fg = await sharp(buffer).resize(W, H, { fit: 'inside' }).toBuffer();
    const fm = await sharp(fg).metadata();
    return await sharp(bg).composite([{
      input: fg, top: Math.round((H - (fm.height || H)) / 2), left: Math.round((W - (fm.width || W)) / 2),
    }]).jpeg({ quality: 88 }).toBuffer();
  } catch { return buffer; }
}

// ── Record of the last wallpaper set per chat (.getwallpaper) ────────────────
function wallpaperFile(jid) {
  const path = require('path');
  const dir = path.join(process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..'), 'database', 'chatwallpapers');
  return { dir, file: path.join(dir, String(jid).replace(/[^a-zA-Z0-9]/g, '_') + '.jpg') };
}
function recordWallpaper(jid, buffer) {
  try {
    const fs = require('fs');
    const { dir, file } = wallpaperFile(jid);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${file}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, buffer); fs.renameSync(tmp, file);
    return true;
  } catch (e) { dbg('could not record wallpaper', { why: String(e?.message || e).slice(0, 80) }); return false; }
}
function readWallpaper(jid) {
  try { const b = require('fs').readFileSync(wallpaperFile(jid).file); return b.length ? b : null; } catch { return null; }
}

module.exports = {
  THEME_IDS, FAMILY_IDS, BUBBLE_PRESETS,
  normalizeChoice, resolveTheme, resolveBubble, parseBubbleCustomization,
  isTargetToken, resolveChatTarget, canTargetOthers, resolveAllowedTarget,
  listThemes, listBubblePresets, familyWireId, findFamily,
  themePayload, bubblePayload,
  protoSupportsChatTheme, protoSettingComplete, toThemeSetting, sendChatTheme, themeRoute, nativeThemeSupported, _resetProbe() { _nativeProbe = undefined; }, encodeThemeMessage, encodeThemeSetting,
  getWallpaperSource, parseDimLevel, setChatWallpaper, protoFields, isImageMessage,
  VORTEX_COLORS, CHAT_THEMES, matchName, colorToArgb, parseSolidSpec, setChatTheme, setChatThemeColor, clearChatTheme,
  groupEditBlocked, GROUP_BLOCK_MESSAGE, toPhoneJid, pointedUser,
  sniffImage, fetchImageLink, profilePictureBuffer, downloadCommandImage, prepareWallpaperImage,
  wallpaperFile, recordWallpaper, readWallpaper,
};
