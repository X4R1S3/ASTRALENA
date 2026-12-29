'use strict';
// Run: node tests/chatTheme.test.js
const assert = require('assert');
const ct = require('../lib/chatTheme');
const baileys = require('../lib/baileys');
const theme = require('../commands/tools/theme');
const chattheme = require('../commands/tools/chattheme');
const bubble = require('../commands/tools/chatbubble');
const background = require('../commands/tools/chatbackground');
const testwp = require('../commands/owner/testwallpaper');
const wpids = require('../commands/owner/wallpaperids');
const settheme = require('../commands/tools/settheme');
const setwallpaper = require('../commands/tools/setwallpaper');
const getwallpaper = require('../commands/tools/getwallpaper');
const fsx0 = require('fs'), osx0 = require('os'), pathx0 = require('path');
const ROOT = fsx0.mkdtempSync(pathx0.join(osx0.tmpdir(), 'ct-'));
process.env.ASTRALENA_PROJECT_ROOT = ROOT;

let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log('  ✓', name); };

const msg = { chat: '123@s.whatsapp.net', sender: '1@s.whatsapp.net', key: { id: 't' } };
function harness({ owner = false, nativeProto = false, encodeProto = false, nativeLib = false, sock: extraSock = {} } = {}) {
  ct._resetProbe();
  baileys.generateWAMessageContent = nativeLib
    ? async c => (c.chatTheme ? { protocolMessage: { type: 34, chatThemeSetting: { colorSchemeId: c.chatTheme.colorSchemeId } } } : { conversation: 'x' })
    : async () => { throw new Error('Invalid media type'); };
  const sent = [], relayed = [], replies = [];
  baileys.proto = nativeProto ? {
    Message: {
      ProtocolMessage: { Type: { CHAT_THEME_SETTING: 34 } },
      ChatThemeSetting: { fromObject: o => o },
      ChatSolidColorWallpaper: { fromObject: o => o },
    },
  } : encodeProto ? { Message: { encode: m => ({ finish: () => Buffer.from('ORIG:' + Object.keys(m).join(',')) }) } } : { Message: {} };
  baileys.generateMessageIDV2 = () => 'MSGID';
  const sock = {
    user: { id: 'bot@s.whatsapp.net' },
    sendMessage: async (...a) => sent.push(a),
    relayMessage: async (...a) => relayed.push(a),
    groupGetInviteInfo: async c => ({ id: '987@g.us', code: c }),
    ...extraSock,
  };
  const bot = { prefix: '.', sock, permission: { isMod: () => owner } };
  const args = (list) => Object.assign([...list], { reply: async t => replies.push(t), prefix: '.' });
  return { sent, relayed, replies, bot, args };
}

(async () => {
  await check('native fallback: theme resolves easy names to minimal scheme ids', async () => {
    const h = harness();
    await theme.execute(h.bot, msg, h.args(['emerald']));
    assert.strictEqual(h.sent[0][1].chatTheme.colorSchemeId, 'Emerald@Minimal');
  });

  await check('list output for every command, nothing sent', async () => {
    for (const c of [theme, chattheme, bubble, background]) {
      const h = harness(); await c.execute(h.bot, msg, h.args(['list']));
      assert(/Available|supports/.test(h.replies[0])); assert.strictEqual(h.sent.length + h.relayed.length, 0);
    }
  });

  await check('chattheme forces doodles on and honours custom colours', async () => {
    const h = harness();
    await chattheme.execute(h.bot, msg, h.args(['dark', 'light=#FF162E24', 'dark=#FF04120D', 'doodle=off']));
    const s = h.sent[0][1].chatTheme.solidColor;
    assert.deepStrictEqual([s.colorLight, s.colorDark, s.isDoodleEnabled], ['#FF162E24', '#FF04120D', true]);
  });

  await check('--dark / --light pick the preset’s own variant', async () => {
    let h = harness();
    await chattheme.execute(h.bot, msg, h.args(['emerald', '--dark']));
    let s = h.sent[0][1].chatTheme.solidColor;
    assert.deepStrictEqual([s.colorLight, s.colorDark, s.doodleColorLight, s.doodleColorDark], ['#FF04120D', '#FF04120D', '#FF234E3A', '#FF234E3A']);
    h = harness();
    await chattheme.execute(h.bot, msg, h.args(['emerald', '--light']));
    s = h.sent[0][1].chatTheme.solidColor;
    assert.deepStrictEqual([s.colorLight, s.colorDark], ['#FFE8F5E9', '#FFE8F5E9']);
    h = harness();
    await chattheme.execute(h.bot, msg, h.args(['white', '--dark']));
    s = h.sent[0][1].chatTheme.solidColor;
    assert.strictEqual(s.colorDark, '#FF424242');
  });

  await check('chatbubble presets, overrides and every extra colour', async () => {
    let h = harness();
    await bubble.execute(h.bot, msg, h.args(['dark']));
    assert.strictEqual(h.sent[0][1].chatTheme.solidColor.doodleColorDark, '#FF234E3A');
    h = harness();
    await bubble.execute(h.bot, msg, h.args(['dark', 'light=#FFABCDEF', 'doodle=off']));
    assert.strictEqual(h.sent[0][1].chatTheme.solidColor.colorLight, '#FFABCDEF');
    assert.strictEqual(h.sent[0][1].chatTheme.solidColor.isDoodleEnabled, false);
    for (const c of ['orange', 'yellow', 'lime', 'teal', 'cyan', 'indigo', 'brown', 'gray', 'black', 'white']) {
      h = harness(); await bubble.execute(h.bot, msg, h.args([c]));
      assert(/^#[0-9A-F]{8}$/.test(h.sent[0][1].chatTheme.solidColor.colorLight), c);
    }
  });

  await check('unknown theme / preset are rejected without sending', async () => {
    const h = harness();
    await theme.execute(h.bot, msg, h.args(['nope']));
    await bubble.execute(h.bot, msg, h.args(['nope']));
    assert(/Unknown/.test(h.replies[0]) && /Unknown/.test(h.replies[1]));
    assert.strictEqual(h.sent.length, 0);
  });

  await check('proto path relays a CHAT_THEME_SETTING protocol message', async () => {
    const h = harness({ nativeProto: true });
    await theme.execute(h.bot, msg, h.args(['emerald']));
    assert.strictEqual(h.sent.length, 0);
    const [jid, content, opts] = h.relayed[0];
    assert.strictEqual(jid, msg.chat);
    assert.strictEqual(content.protocolMessage.type, 34);
    assert.strictEqual(content.protocolMessage.chatThemeSetting.colorSchemeId, 'Emerald@Minimal');
    assert(content.protocolMessage.chatThemeSetting.settingTimestampMs > 0);
    assert.strictEqual(opts.messageId, 'MSGID');
  });

  await check('solid colour: numeric ARGB becomes hex string; doodle tint only if proto has it', () => {
    const noDoodle = { Message: { ChatSolidColorWallpaper: { fromObject: o => ({ colorLight: o.colorLight }) } } };
    const withDoodle = { Message: { ChatSolidColorWallpaper: { fromObject: o => o } } };
    const t = { solidColor: { colorLight: '#FFFFFFFF', colorDark: 0xFF202020, doodleColorLight: '#FF111111', doodleColorDark: 0xFF202020, isDoodleEnabled: true } };
    const a = ct.toThemeSetting(t, noDoodle).solidColor;
    assert.strictEqual(a.colorDark, '#FF202020'); assert.strictEqual(a.doodleColorLight, undefined);
    const b = ct.toThemeSetting(t, withDoodle).solidColor;
    assert.strictEqual(b.doodleColorDark, '#FF202020');
  });

  await check('chatTheme ids: family -> @Tonal, animated wallpaper dim level', () => {
    const proto = { Message: {} };
    assert.strictEqual(ct.toThemeSetting({ chatThemeId: 'WhatsApp-Green' }, proto).colorSchemeId, 'WhatsApp-Green@Tonal');
    assert.strictEqual(ct.toThemeSetting({ colorSchemeId: 'X@Y' }, proto).colorSchemeId, 'X@Y');
    const a = ct.toThemeSetting({ animatedWallpaper: { id: 'A1', dimLevel: 0.25 } }, proto).animatedWallpaper;
    assert.deepStrictEqual(a, { animatedWallpaperId: 'A1', dimLevel: 0.25 });
  });

  await check('targets: phone jid / group link are owner-only, current chat is public', async () => {
    let h = harness();
    await theme.execute(h.bot, msg, h.args(['5551234567@s.whatsapp.net', 'emerald']));
    assert(/Only the owner/.test(h.replies[0])); assert.strictEqual(h.sent.length, 0);
    h = harness({ owner: true });
    await theme.execute(h.bot, msg, h.args(['5551234567@s.whatsapp.net', 'emerald']));
    await chattheme.execute(h.bot, msg, h.args(['https://chat.whatsapp.com/ABC123', 'blue', '--dark']));
    assert.deepStrictEqual(h.sent.map(s => s[0]), ['5551234567@s.whatsapp.net', '987@g.us']);
  });

  await check('chatbackground: dim parsing, URL guard, uploads to WhatsApp as customImage', async () => {
    assert.strictEqual(ct.parseDimLevel(['dim=0.35']), 0.35);
    assert.strictEqual(ct.parseDimLevel(['dim=9']), 1);
    assert.strictEqual(ct.parseDimLevel([]), 0);
    let h = harness({ nativeProto: true });
    await background.execute(h.bot, msg, h.args(['http://127.0.0.1/x.jpg']));
    assert(/not allowed/.test(h.replies[0]));
    // replied image -> prepareWAMessageMedia -> customImage
    baileys.prepareWAMessageMedia = async (c, o) => {
      assert(Buffer.isBuffer(c.image) && typeof o.upload === 'function');
      return { imageMessage: { directPath: '/v/p', mediaKey: Buffer.from('k'), fileEncSha256: Buffer.from('e'), fileSha256: Buffer.from('s') } };
    };
    h = harness({ nativeProto: true }); h.bot.sock.waUploadToServer = async () => ({});
    const quoted = { mtype: 'imageMessage', download: async () => Buffer.from('IMG') };
    await background.execute(h.bot, { ...msg, quoted }, h.args(['dim=0.4']));
    const ci = h.relayed[0][1].protocolMessage.chatThemeSetting.customImage;
    assert.strictEqual(ci.directPath, '/v/p'); assert.strictEqual(ci.dimLevel, 0.4);
    // no source
    h = harness({ nativeProto: true });
    await background.execute(h.bot, msg, h.args([]));
    assert(/reply to an image/i.test(h.replies[0]));
  });

  await check('owner tools: wallpaperids lists families, testwallpaper sends chatThemeId / animated', async () => {
    let h = harness({ nativeProto: true });
    await wpids.execute(h.bot, msg, h.args([]));
    assert(/WhatsApp-Green → WhatsApp-Green@Tonal/.test(h.replies[0]));
    await testwp.execute(h.bot, msg, h.args(['whatsapp-green']));
    assert.strictEqual(h.relayed[0][1].protocolMessage.chatThemeSetting.colorSchemeId, 'WhatsApp-Green@Tonal');
    await testwp.execute(h.bot, msg, h.args(['animated', 'AW1']));
    assert.strictEqual(h.relayed[1][1].protocolMessage.chatThemeSetting.animatedWallpaper.animatedWallpaperId, 'AW1');
    await testwp.execute(h.bot, msg, h.args(['bogus']));
    assert(/Unknown theme ID/.test(h.replies.at(-1)));
    assert.strictEqual(testwp.ownerOnly, true); assert.strictEqual(wpids.ownerOnly, true);
  });

  // ── hand-encoded protobuf (library proto without ChatThemeSetting) ──────────
  // Minimal protobuf reader used to verify the bytes against WhatsApp's field numbers.
  const readVarint = (b, o) => { let v = 0n, sh = 0n, i = o; for (;;) { const x = b[i++]; v |= BigInt(x & 0x7f) << sh; if (!(x & 0x80)) break; sh += 7n; } return [v, i]; };
  function fields(buf) {
    const out = []; let o = 0;
    while (o < buf.length) {
      let tag; [tag, o] = readVarint(buf, o);
      const field = Number(tag >> 3n), wire = Number(tag & 7n);
      if (wire === 0) { let v; [v, o] = readVarint(buf, o); out.push({ field, v }); }
      else if (wire === 2) { let l; [l, o] = readVarint(buf, o); out.push({ field, b: buf.subarray(o, o + Number(l)) }); o += Number(l); }
      else if (wire === 5) { out.push({ field, f: buf.readFloatLE(o), n: buf.readUInt32LE(o) }); o += 4; }
      else throw new Error('wire ' + wire);
    }
    return out;
  }
  const one = (list, f) => list.find(x => x.field === f);

  await check('wire format: colour scheme -> Message.protocolMessage{ type 34, chatThemeSetting{ id } }', () => {
    const msgF = fields(ct.encodeThemeMessage({ settingTimestampMs: 1766229000000, colorSchemeId: 'Emerald@Minimal' }));
    assert.strictEqual(msgF.length, 1); assert.strictEqual(msgF[0].field, 12);
    const pm = fields(msgF[0].b);
    assert.strictEqual(one(pm, 2).v, 34n);
    const st = fields(one(pm, 30).b);
    assert.strictEqual(one(st, 3).b.toString(), 'Emerald@Minimal');
    assert.strictEqual(one(st, 1).v, 1766229000000n);
  });

  await check('wire format: solid colour, custom image and animated wallpaper fields', () => {
    const pm = fields(one(fields(ct.encodeThemeMessage({ settingTimestampMs: 1, solidColor: { colorLight: '#FFE8F5E9', colorDark: '#FF04120D', isDoodleEnabled: true } })), 12).b);
    const solid = fields(one(fields(one(pm, 30).b), 11).b);
    assert.deepStrictEqual([one(solid, 1).n, one(solid, 2).n, one(solid, 3).v], [0xFFE8F5E9, 0xFF04120D, 1n]);
    const ci = fields(one(fields(one(fields(one(fields(ct.encodeThemeMessage({ settingTimestampMs: 1, customImage: { directPath: '/v/p', mediaKey: Buffer.from('k'), fileEncSha256: Buffer.from('e'), fileSha256: Buffer.from('s'), dimLevel: 0.5 } }), ), 12).b), 30).b), 13).b);
    assert.deepStrictEqual([one(ci, 1).b.toString(), one(ci, 2).b.toString(), one(ci, 3).b.toString(), one(ci, 4).b.toString(), one(ci, 5).f], ['/v/p', 'k', 'e', 's', 0.5]);
    const an = fields(one(fields(one(fields(one(fields(ct.encodeThemeMessage({ settingTimestampMs: 1, animatedWallpaper: { animatedWallpaperId: 'AW1', dimLevel: 0.25 } })), 12).b), 30).b), 14).b);
    assert.deepStrictEqual([one(an, 1).b.toString(), one(an, 2).f], ['AW1', 0.25]);
  });

  await check('proto without ChatThemeSetting: theme is relayed as hand-encoded bytes', async () => {
    const h = harness({ encodeProto: true });
    await theme.execute(h.bot, msg, h.args(['emerald']));
    assert.strictEqual(h.sent.length, 0); assert.strictEqual(h.relayed.length, 1);
    const [jid, message, opts] = h.relayed[0];
    assert.strictEqual(jid, msg.chat); assert.strictEqual(opts.messageId, 'MSGID');
    assert.strictEqual(opts.mediaTypeOverride, 'chat_theme');
    assert.strictEqual(message.protocolMessage.type, 34);
    assert(Buffer.isBuffer(message.messageContextInfo?.messageSecret) && message.messageContextInfo.messageSecret.length === 32);
    // the library's encoder is now hooked: our message encodes to the raw bytes...
    const bytes = Buffer.from(baileys.proto.Message.encode(message).finish());
    const top = fields(bytes);
    const st = fields(one(fields(one(top, 12).b), 30).b);
    assert.strictEqual(one(st, 3).b.toString(), 'Emerald@Minimal');
    assert.strictEqual(one(fields(one(top, 35).b), 3).b.length, 32);
    // ...and every other message still goes through the library's own encoder
    assert.strictEqual(baileys.proto.Message.encode({ conversation: 'hi' }).finish().toString(), 'ORIG:conversation');
    assert(/Chat theme changed to Emerald@Minimal\./.test(h.replies[0]));
  });

  await check('own-device copy (deviceSentMessage) also carries the theme setting', async () => {
    const h = harness({ encodeProto: true });
    await chattheme.execute(h.bot, msg, h.args(['emerald']));
    const message = h.relayed[0][1];
    const wrapped = { deviceSentMessage: { destinationJid: msg.chat, message }, messageContextInfo: {} };
    const out = Buffer.from(baileys.proto.Message.encode(wrapped).finish());
    assert(out.subarray(0, 5).toString() === 'ORIG:');
    const tail = out.subarray(out.indexOf(Buffer.from([0xfa, 0x01])));     // field 31, wire 2
    const dev = fields(one(fields(tail), 31).b);
    const st = fields(one(fields(one(fields(one(dev, 2).b), 12).b), 30).b);
    assert.strictEqual(one(fields(one(st, 11).b), 1).n, 0xFFE8F5E9);
  });

  await check('replies are plain text: no box frames anywhere', async () => {
    for (const c of [theme, chattheme, bubble, background, testwp, wpids]) {
      for (const a of [['list'], ['nope'], []]) {
        const h = harness(); await c.execute(h.bot, msg, h.args(a));
        for (const r of h.replies) assert(!/[╭╰│❍]/.test(r), `${c.name}: ${r}`);
      }
    }
  });

  await check('library with native { chatTheme } support: sent exactly like CODY, nothing relayed', async () => {
    let h = harness({ nativeLib: true });
    await chattheme.execute(h.bot, msg, h.args(['yellow']));
    assert.strictEqual(h.relayed.length, 0);
    assert.strictEqual(h.sent.length, 1);
    assert.strictEqual(h.sent[0][0], msg.chat);
    const sc = h.sent[0][1].chatTheme.solidColor;
    assert(/^#[0-9A-F]{8}$/.test(sc.colorLight) && sc.isDoodleEnabled === true);
    assert(/Solid chat theme applied: yellow/.test(h.replies[0]));
    h = harness({ nativeLib: true });
    await theme.execute(h.bot, msg, h.args(['emerald']));
    assert.strictEqual(h.sent[0][1].chatTheme.colorSchemeId, 'Emerald@Minimal');
  });

  await check('library without native support (probe throws): falls through to proto / raw relay', async () => {
    let h = harness({ nativeProto: true });
    await chattheme.execute(h.bot, msg, h.args(['yellow']));
    assert.strictEqual(h.sent.length, 0); assert.strictEqual(h.relayed.length, 1);
    h = harness({ encodeProto: true });
    await chattheme.execute(h.bot, msg, h.args(['yellow']));
    assert.strictEqual(h.sent.length, 0); assert.strictEqual(h.relayed.length, 1);
  });

  await check('.themeprobe reports the route, in plain text, owner-only', async () => {
    const probe = require('../commands/owner/themeprobe');
    assert.strictEqual(probe.ownerOnly, true);
    let h = harness({ nativeLib: true });
    await probe.execute(h.bot, msg, h.args([]));
    assert(/Route used: native/.test(h.replies[0]) && !/[╭╰│❍]/.test(h.replies[0]));
    h = harness({ encodeProto: true });
    await probe.execute(h.bot, msg, h.args([]));
    assert(/Route used: raw/.test(h.replies[0]));
    h = harness({ nativeProto: true });
    await probe.execute(h.bot, msg, h.args([]));
    assert(/Route used: proto/.test(h.replies[0]));
  });

  await check('every relayed theme is flagged type="media" (proto and raw routes)', async () => {
    for (const opt of [{ nativeProto: true }, { encodeProto: true }]) {
      const h = harness(opt);
      await chattheme.execute(h.bot, msg, h.args(['yellow']));
      assert.deepStrictEqual(h.relayed[0][2].additionalAttributes, { type: 'media' });
      assert.strictEqual(h.relayed[0][2].messageId, 'MSGID');
    }
  });

  await check('solid colour fills the field names the library really declares (numeric ARGB variant)', () => {
    class Solid {}
    Object.assign(Solid.prototype, { backgroundLightArgb: null, backgroundDarkArgb: null, doodleLightArgb: null, doodleDarkArgb: null, isDoodleEnabled: null });
    const proto = { Message: { ChatSolidColorWallpaper: Solid } };
    const t = { solidColor: { colorLight: '#FFFFEB3B', colorDark: '#FF33300A', doodleColorLight: '#FFC8B900', doodleColorDark: '#FF665C00', isDoodleEnabled: true } };
    const sc = ct.toThemeSetting(t, proto).solidColor;
    assert.deepStrictEqual(sc, { backgroundLightArgb: 0xFFFFEB3B, backgroundDarkArgb: 0xFF33300A, doodleLightArgb: 0xFFC8B900, doodleDarkArgb: 0xFF665C00, isDoodleEnabled: true });
    // string-field variant (colorLight / doodleColorLight) is filled too
    class Solid2 {}
    Object.assign(Solid2.prototype, { colorLight: null, colorDark: null, doodleColorLight: null, doodleColorDark: null, isDoodleEnabled: null });
    const sc2 = ct.toThemeSetting(t, { Message: { ChatSolidColorWallpaper: Solid2 } }).solidColor;
    assert.deepStrictEqual(sc2, { colorLight: '#FFFFEB3B', colorDark: '#FF33300A', doodleColorLight: '#FFC8B900', doodleColorDark: '#FF665C00', isDoodleEnabled: true });
    assert.deepStrictEqual(ct.protoFields(proto, 'ChatSolidColorWallpaper').sort(), ['backgroundDarkArgb', 'backgroundLightArgb', 'doodleDarkArgb', 'doodleLightArgb', 'isDoodleEnabled']);
  });

  await check('wallpaper uploads as chat-wallpaper-image when the library can, else as an image', async () => {
    const fsx = require('fs'); const os = require('os'); const pth = require('path');
    let h = harness({ nativeProto: true });
    const enc = pth.join(os.tmpdir(), 'wp-test.enc'); fsx.writeFileSync(enc, 'x');
    baileys.encryptedStream = async (b, type) => { assert.strictEqual(type, 'chat-wallpaper-image'); return { mediaKey: Buffer.from('mk'), encFilePath: enc, fileSha256: Buffer.from('s'), fileEncSha256: Buffer.from('e') }; };
    h.bot.sock.waUploadToServer = async (file, o) => { assert.strictEqual(o.mediaType, 'chat-wallpaper-image'); return { directPath: '/v/wall' }; };
    await ct.setChatWallpaper(h.bot.sock, msg.chat, { buffer: Buffer.from('IMG') }, { dimLevel: 0.2 });
    const ci = h.relayed[0][1].protocolMessage.chatThemeSetting.customImage;
    assert.strictEqual(ci.directPath, '/v/wall'); assert.strictEqual(ci.dimLevel, 0.2);
    assert.deepStrictEqual(h.relayed[0][2].additionalAttributes, { type: 'media' });
    // unsupported media type -> falls back to the image upload
    baileys.encryptedStream = async () => { throw new Error('unknown media type'); };
    baileys.prepareWAMessageMedia = async () => ({ imageMessage: { directPath: '/v/img', mediaKey: Buffer.from('k'), fileEncSha256: Buffer.from('e'), fileSha256: Buffer.from('s') } });
    h = harness({ nativeProto: true }); h.bot.sock.waUploadToServer = async () => ({});
    await ct.setChatWallpaper(h.bot.sock, msg.chat, { buffer: Buffer.from('IMG') });
    assert.strictEqual(h.relayed[0][1].protocolMessage.chatThemeSetting.customImage.directPath, '/v/img');
    delete baileys.encryptedStream;
  });

  // ═══ Vortex features ═══════════════════════════════════════════════════════
  const wire = h => (h.sent[0]?.[1]?.chatTheme) || h.relayed[0]?.[1]?.protocolMessage?.chatThemeSetting;

  await check('Vortex colours: all 20 names + hex parse to opaque ARGB', () => {
    assert.strictEqual(Object.keys(ct.VORTEX_COLORS).length, 20);
    assert.strictEqual(ct.colorToArgb('pink'), 0xFFFF69B4);
    assert.strictEqual(ct.colorToArgb('#ff69b4'), 0xFFFF69B4);
    assert.strictEqual(ct.colorToArgb('80ff69b4'), 0x80FF69B4);
    assert.strictEqual(ct.colorToArgb('grey'), ct.colorToArgb('gray'));
    assert.strictEqual(ct.colorToArgb('nope'), null);
    for (const c of Object.keys(ct.VORTEX_COLORS)) assert(ct.colorToArgb(c) > 0xFF000000, c);
  });

  await check('Vortex fuzzy theme match + numbered list of the 9 WhatsApp themes', () => {
    assert.strictEqual(ct.CHAT_THEMES.length, 9);
    assert.strictEqual(ct.matchName(ct.CHAT_THEMES, 'emerald'), 'Emerald@Minimal');
    assert.strictEqual(ct.matchName(ct.CHAT_THEMES, 'royal'), 'Royal-Blue@Minimal');
    assert.strictEqual(ct.matchName(ct.CHAT_THEMES, 'tonal blue'), null);
    assert.strictEqual(ct.matchName(ct.CHAT_THEMES, 'whatsapp'), 'WhatsApp-Green@Minimal');
    assert.strictEqual(ct.matchName(ct.CHAT_THEMES, ''), null);
  });

  await check('parseSolidSpec understands Vortex and CODY syntax, and who wins on shared names', () => {
    let r = ct.parseSolidSpec(['pink'], { vortexFirst: true }).solidColor;
    assert.deepStrictEqual(r, { colorLight: '#FFFF69B4', colorDark: '#FFFF69B4', isDoodleEnabled: true });
    r = ct.parseSolidSpec(['pink'], { vortexFirst: false }).solidColor;           // CODY's own pink pair
    assert.deepStrictEqual([r.colorLight, r.colorDark], ['#FFFCE4EC', '#FF4A102A']);
    r = ct.parseSolidSpec(['blue', 'navy'], { vortexFirst: false }).solidColor;   // light + dark pair
    assert.deepStrictEqual([r.colorLight, r.colorDark], ['#FF1E90FF', '#FF000080']);
    r = ct.parseSolidSpec(['#ff0000', 'nodoodle']).solidColor;
    assert.deepStrictEqual([r.colorLight, r.colorDark, r.isDoodleEnabled], ['#FFFF0000', '#FFFF0000', false]);
    r = ct.parseSolidSpec(['gold']).solidColor;                                   // Vortex-only name works anywhere
    assert.strictEqual(r.colorLight, '#FFD4AF37');
    r = ct.parseSolidSpec(['indigo'], { vortexFirst: true }).solidColor;          // CODY-only name works in Vortex flow
    assert.strictEqual(r.colorLight, '#FFE8EAF6');
    assert.deepStrictEqual(ct.parseSolidSpec(['blue', 'zzz']), { error: 'dark' });
    assert.strictEqual(ct.parseSolidSpec(['zzz']), null);
    assert.strictEqual(ct.parseSolidSpec([]), null);
  });

  await check('CODY commands accept Vortex colours too (.chattheme gold / #hex / blue navy / nodoodle)', async () => {
    let h = harness(); await chattheme.execute(h.bot, msg, h.args(['gold']));
    assert.strictEqual(wire(h).solidColor.colorLight, '#FFD4AF37');
    h = harness(); await chatbubbleRun(h, ['#00ff00', 'nodoodle']);
    assert.strictEqual(wire(h).solidColor.isDoodleEnabled, false);
    h = harness(); await chattheme.execute(h.bot, msg, h.args(['blue', 'navy']));
    assert.deepStrictEqual([wire(h).solidColor.colorLight, wire(h).solidColor.colorDark, wire(h).solidColor.isDoodleEnabled], ['#FF1E90FF', '#FF000080', true]);
    h = harness(); await chattheme.execute(h.bot, msg, h.args(['blue', 'zzz']));
    assert(/not valid/.test(h.replies[0]) && h.sent.length === 0);
  });
  async function chatbubbleRun(h, a) { await bubble.execute(h.bot, msg, h.args(a)); }

  await check('.settheme: list, number, name, scheme, unknown — Vortex wording', async () => {
    assert.strictEqual(settheme.ownerOnly, true);
    let h = harness(); await settheme.execute(h.bot, msg, h.args([]));
    assert(/Chat themes:\n1\. Default-Blue@Minimal/.test(h.replies[0]) && /Solid color: \.settheme pink/.test(h.replies[0]) && /Remove: \.settheme clear/.test(h.replies[0]));
    assert(!/[╭╰│❍]/.test(h.replies[0]));
    h = harness(); await settheme.execute(h.bot, msg, h.args(['3']));
    assert.strictEqual(wire(h).colorSchemeId, 'Emerald@Minimal'); assert.strictEqual(h.replies[0], 'Theme set to Emerald@Minimal');
    h = harness(); await settheme.execute(h.bot, msg, h.args(['royal']));
    assert.strictEqual(wire(h).colorSchemeId, 'Royal-Blue@Minimal');
    h = harness(); await settheme.execute(h.bot, msg, h.args(['emerald']));          // a theme name, not a colour
    assert.strictEqual(wire(h).colorSchemeId, 'Emerald@Minimal');
    h = harness(); await settheme.execute(h.bot, msg, h.args(['scheme', 'Pink@Minimal']));
    assert.strictEqual(wire(h).colorSchemeId, 'Pink@Minimal');
    h = harness(); await settheme.execute(h.bot, msg, h.args(['scheme']));
    assert(/Give a scheme id/.test(h.replies[0]) && h.sent.length === 0);
    h = harness(); await settheme.execute(h.bot, msg, h.args(['zzzzzzzz']));
    assert(/Unknown theme\. Use \.settheme list/.test(h.replies[0]) && h.sent.length === 0);
  });

  await check('.settheme colours: pink, #hex, light+dark, flat, "color" keyword, CODY names, clear', async () => {
    let h = harness(); await settheme.execute(h.bot, msg, h.args(['pink']));
    assert.deepStrictEqual([wire(h).solidColor.colorLight, wire(h).solidColor.colorDark, wire(h).solidColor.isDoodleEnabled], ['#FFFF69B4', '#FFFF69B4', true]);
    assert.strictEqual(h.replies[0], 'Theme color set.');
    h = harness(); await settheme.execute(h.bot, msg, h.args(['#ff69b4']));
    assert.strictEqual(wire(h).solidColor.colorLight, '#FFFF69B4');
    h = harness(); await settheme.execute(h.bot, msg, h.args(['blue', 'navy']));
    assert.deepStrictEqual([wire(h).solidColor.colorLight, wire(h).solidColor.colorDark], ['#FF1E90FF', '#FF000080']);
    h = harness(); await settheme.execute(h.bot, msg, h.args(['blue', 'nodoodle']));
    assert.strictEqual(wire(h).solidColor.isDoodleEnabled, false); assert.strictEqual(h.replies[0], 'Theme color set (flat, no doodle).');
    h = harness(); await settheme.execute(h.bot, msg, h.args(['color', 'gold']));
    assert.strictEqual(wire(h).solidColor.colorLight, '#FFD4AF37');
    h = harness(); await settheme.execute(h.bot, msg, h.args(['solid']));
    assert(/Give a color name or hex/.test(h.replies[0]));
    h = harness(); await settheme.execute(h.bot, msg, h.args(['blue', 'zzz']));
    assert(/dark color is not valid/.test(h.replies[0]) && h.sent.length === 0);
    h = harness(); await settheme.execute(h.bot, msg, h.args(['indigo']));              // CODY colour in the Vortex command
    assert.strictEqual(wire(h).solidColor.colorLight, '#FFE8EAF6');
    h = harness(); await settheme.execute(h.bot, msg, h.args(['clear']));
    assert.strictEqual(wire(h).clearTheme, true); assert.strictEqual(h.replies[0], 'Chat theme cleared.');
    h = harness({ nativeProto: true }); await settheme.execute(h.bot, msg, h.args(['reset']));
    assert.strictEqual(h.relayed[0][1].protocolMessage.chatThemeSetting.clearTheme, true);
  });

  await check('.settheme @user / reply: sets that user\'s DM, mentions them in the answer', async () => {
    const lidSock = { signalRepository: { lidMapping: { getPNForLID: async l => (l === '555@lid' ? '2348000000001@s.whatsapp.net' : null) } } };
    let h = harness({ sock: lidSock });
    const m1 = { ...msg, chat: '120363@g.us', isGroup: true, mentions: ['2347000000002@s.whatsapp.net'] };
    await settheme.execute(h.bot, m1, h.args(['@2347000000002', 'pink']));
    assert.strictEqual(h.sent[0][0], '2347000000002@s.whatsapp.net');
    assert.strictEqual(h.replies[0], 'Theme color set for @2347000000002.');
    // reply in a group, LID resolved to a phone number
    h = harness({ sock: lidSock });
    const m2 = { ...msg, chat: '120363@g.us', isGroup: true, quoted: { key: { participant: '555@lid' } } };
    await settheme.execute(h.bot, m2, h.args(['red']));
    assert.strictEqual(h.sent[0][0], '2348000000001@s.whatsapp.net');
    // unresolvable LID -> Vortex message, nothing sent
    h = harness({ sock: lidSock });
    await settheme.execute(h.bot, { ...m2, quoted: { key: { participant: '999@lid' } } }, h.args(['red']));
    assert(/could not find that user's real number/.test(h.replies[0]) && h.sent.length === 0);
    // replying to the bot itself does not redirect the theme
    h = harness({ sock: lidSock });
    await settheme.execute(h.bot, { ...m2, quoted: { key: { participant: 'bot@s.whatsapp.net' } } }, h.args(['red']));
    assert.strictEqual(h.sent[0][0], '120363@g.us');
    // explicit number target
    h = harness(); await settheme.execute(h.bot, msg, h.args(['2349999999999', 'teal']));
    assert.strictEqual(h.sent[0][0], '2349999999999@s.whatsapp.net');
  });

  await check('group where only admins can edit info: bot not admin -> Vortex message, nothing sent', async () => {
    const group = '120363000000000000@g.us';
    const mk = (restrict, admin) => ({ user: { id: '2349000000000:5@s.whatsapp.net', lid: '111222@lid' },
      groupMetadata: async () => ({ subject: 'G', restrict, participants: [{ id: '111222@lid', admin }] }) });
    assert.strictEqual(await ct.groupEditBlocked(mk(true, null), group), true);
    assert.strictEqual(await ct.groupEditBlocked(mk(true, 'admin'), group), false);
    assert.strictEqual(await ct.groupEditBlocked(mk(true, 'superadmin'), group), false);
    assert.strictEqual(await ct.groupEditBlocked(mk(false, null), group), false, 'members may edit: fine');
    assert.strictEqual(await ct.groupEditBlocked(mk(true, null), '123@s.whatsapp.net'), false);
    assert.strictEqual(await ct.groupEditBlocked({ groupMetadata: async () => { throw new Error('x'); } }, group), false);
    for (const [cmd, a] of [[settheme, ['pink']], [theme, ['emerald']], [chattheme, ['pink']], [bubble, ['pink']]]) {
      const h = harness({ owner: true, sock: mk(true, null) });
      await cmd.execute(h.bot, { ...msg, chat: group, isGroup: true }, h.args(a));
      assert.strictEqual(h.replies[0], ct.GROUP_BLOCK_MESSAGE, cmd.name);
      assert.strictEqual(h.sent.length + h.relayed.length, 0);
    }
  });

  await check('.theme also got clear, numbers and fuzzy names', async () => {
    let h = harness(); await theme.execute(h.bot, msg, h.args(['clear']));
    assert.strictEqual(wire(h).clearTheme, true);
    h = harness(); await theme.execute(h.bot, msg, h.args(['2']));
    assert.strictEqual(wire(h).colorSchemeId, 'Default-Blue@Tonal@Minimal');
    h = harness(); await theme.execute(h.bot, msg, h.args(['tyrian']));
    assert.strictEqual(wire(h).colorSchemeId, 'Tyrian-Purple@Minimal');
  });

  await check('wallpaper sources: replied image, link, profile picture (+ none / failure messages)', async () => {
    const downloaded = Buffer.from('REPLIED-IMAGE');
    const quoted = { message: { imageMessage: {} }, download: async () => downloaded };
    let h = harness({ nativeProto: true, sock: { waUploadToServer: async () => ({ directPath: '/v/w' }) } });
    baileys.encryptedStream = async () => ({ mediaKey: Buffer.from('k'), encFilePath: pathx0.join(ROOT, 'x.enc'), fileSha256: Buffer.from('s'), fileEncSha256: Buffer.from('e') });
    fsx0.writeFileSync(pathx0.join(ROOT, 'x.enc'), 'x');
    await setwallpaper.execute(h.bot, { ...msg, quoted }, h.args([]));
    assert.strictEqual(h.replies[0], 'Wallpaper set for this chat.');
    assert.strictEqual(h.relayed[0][1].protocolMessage.chatThemeSetting.customImage.directPath, '/v/w');
    assert.deepStrictEqual(h.relayed[0][2].additionalAttributes, { type: 'media' });
    assert.strictEqual(ct.readWallpaper(msg.chat).toString(), 'REPLIED-IMAGE', 'recorded for .getwallpaper');

    // nothing to use -> Vortex usage text
    h = harness({ nativeProto: true });
    await setwallpaper.execute(h.bot, msg, h.args([]));
    assert(/Use: \.setwallpaper with an image caption, reply to an image, \.setwallpaper @user/.test(h.replies[0]));
    // image that cannot be downloaded
    h = harness({ nativeProto: true });
    await setwallpaper.execute(h.bot, { ...msg, quoted: { message: { imageMessage: {} }, download: async () => { throw new Error('gone'); } } }, h.args([]));
    assert.strictEqual(h.replies[0], 'Could not download that image. Try again with a fresh copy.');
    // private/local links are refused
    h = harness({ nativeProto: true });
    await setwallpaper.execute(h.bot, msg, h.args(['http://127.0.0.1/a.jpg']));
    assert(/Could not fetch an image from that link/.test(h.replies[0]));
    // profile picture: none / failure
    h = harness({ nativeProto: true, sock: { profilePictureUrl: async () => { const e = new Error('item-not-found'); e.output = { statusCode: 404 }; throw e; } } });
    await setwallpaper.execute(h.bot, { ...msg, mentions: ['2347000000002@s.whatsapp.net'] }, h.args([]));
    assert.strictEqual(h.replies[0], 'That user has no profile picture.');
    h = harness({ nativeProto: true, sock: { profilePictureUrl: async () => { throw new Error('boom'); } } });
    await setwallpaper.execute(h.bot, { ...msg, mentions: ['2347000000002@s.whatsapp.net'] }, h.args([]));
    assert.strictEqual(h.replies[0], "Could not fetch that user's profile picture. Try again.");
    delete baileys.encryptedStream;
  });

  await check('setwallpaper in a group: unknown group, restricted group, success with group name', async () => {
    baileys.prepareWAMessageMedia = async () => ({ imageMessage: { directPath: '/v/i', mediaKey: Buffer.from('k'), fileEncSha256: Buffer.from('e'), fileSha256: Buffer.from('s') } });
    const q = { message: { imageMessage: {} }, download: async () => Buffer.from('IMG2') };
    const group = '120363111@g.us';
    let h = harness({ nativeProto: true, sock: { groupMetadata: async () => { throw new Error('not in group'); }, waUploadToServer: async () => ({}) } });
    await setwallpaper.execute(h.bot, { ...msg, chat: group, isGroup: true, quoted: q }, h.args([]));
    assert(/I'm not in that group/.test(h.replies[0]));
    h = harness({ nativeProto: true, sock: { groupMetadata: async () => ({ subject: 'Fam', restrict: true, participants: [] }), waUploadToServer: async () => ({}) } });
    await setwallpaper.execute(h.bot, { ...msg, chat: group, isGroup: true, quoted: q }, h.args([]));
    assert.strictEqual(h.replies[0], ct.GROUP_BLOCK_MESSAGE);
    h = harness({ nativeProto: true, sock: { groupMetadata: async () => ({ subject: 'Fam', restrict: false, participants: [] }), waUploadToServer: async () => ({}) } });
    await setwallpaper.execute(h.bot, { ...msg, chat: group, isGroup: true, quoted: q }, h.args(['dim=0.3']));
    assert.strictEqual(h.replies[0], 'Wallpaper set for Fam.');
    assert.strictEqual(h.relayed[0][1].protocolMessage.chatThemeSetting.customImage.dimLevel, 0.3);
  });

  await check('.getwallpaper returns what .setwallpaper recorded (or the Vortex "none yet" text)', async () => {
    ct.recordWallpaper('4444@s.whatsapp.net', Buffer.from('SAVED'));
    let h = harness({ sock: { groupMetadata: async () => ({ subject: 'S' }) } });
    await getwallpaper.execute(h.bot, { ...msg, chat: '4444@s.whatsapp.net' }, h.args([]));
    assert.strictEqual(h.sent[0][1].image.toString(), 'SAVED');
    assert.strictEqual(h.sent[0][1].caption, 'Wallpaper set for this chat');
    h = harness(); await getwallpaper.execute(h.bot, { ...msg, chat: '5555@s.whatsapp.net' }, h.args([]));
    assert.strictEqual(h.replies[0], 'No wallpaper has been set for this chat with .setwallpaper yet.');
    assert.strictEqual(getwallpaper.ownerOnly && setwallpaper.ownerOnly, true);
  });

  await check('chatbackground uses the same pipeline (replied image + record)', async () => {
    const h = harness({ nativeProto: true, sock: { waUploadToServer: async () => ({}) } });
    baileys.prepareWAMessageMedia = async () => ({ imageMessage: { directPath: '/v/bg', mediaKey: Buffer.from('k'), fileEncSha256: Buffer.from('e'), fileSha256: Buffer.from('s') } });
    await background.execute(h.bot, { ...msg, chat: '6666@s.whatsapp.net', quoted: { message: { imageMessage: {} }, download: async () => Buffer.from('BG') } }, h.args(['dim=0.1']));
    assert(/Chat wallpaper updated/.test(h.replies[0]));
    assert.strictEqual(ct.readWallpaper('6666@s.whatsapp.net').toString(), 'BG');
  });

  await check('wallpaper preparation: unreadable images pass through unchanged', async () => {
    const raw = Buffer.from('not-an-image');
    assert.strictEqual(await ct.prepareWallpaperImage(raw), raw);
    assert.strictEqual(ct.sniffImage(Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0, 0, 0, 0, 0, 0, 0, 0])), 'image/jpeg');
    assert.strictEqual(ct.sniffImage(Buffer.from('RIFFxxxxWEBPyyyy')), 'image/webp');
    assert.strictEqual(ct.sniffImage(Buffer.from('short')), null);
  });

  await check('regression: dropped proto fields fall back to raw protobuf and survive fromObject()', async () => {
    const h = harness();
    baileys.proto = {
      Message: {
        ProtocolMessage: { Type: { CHAT_THEME_SETTING: 34 } },
        ChatThemeSetting: {
          fromObject: () => ({ settingTimestampMs: 1, solidColor: { backgroundLightArgb: 0, backgroundDarkArgb: 0, isDoodleEnabled: true } }),
        },
        fromObject: o => ({ ...o }), // strips Symbol properties
        encode: m => ({ finish: () => Buffer.from('ORIG:' + Object.keys(m).join(',')) }),
      },
    };
    await chattheme.execute(h.bot, msg, h.args(['yellow']));
    assert.strictEqual(h.relayed.length, 1);
    const relayedMsg = h.relayed[0][1];
    assert.deepStrictEqual(h.relayed[0][2].additionalAttributes, { type: 'media' });
    assert.strictEqual(h.relayed[0][2].mediaTypeOverride, 'chat_theme');
    assert(Buffer.isBuffer(relayedMsg.messageContextInfo?.messageSecret) && relayedMsg.messageContextInfo.messageSecret.length === 32);
    const afterFromObj = baileys.proto.Message.fromObject(relayedMsg);
    const bytes = Buffer.from(baileys.proto.Message.encode(afterFromObj).finish());
    const pm = fields(one(fields(bytes), 12).b);
    const st = fields(one(pm, 30).b);
    const sc = fields(one(st, 11).b);
    assert.strictEqual(one(sc, 1).n, 0xFFFFFDE7);
    assert.strictEqual(one(sc, 2).n, 0xFFF57F17);
    assert.strictEqual(one(sc, 3).v, 1n);
    assert.strictEqual(one(sc, 4).n, 0xFFFFF59D);
    assert.strictEqual(one(sc, 5).n, 0xFFF9A825);
  });

  await check('regression: dropped customImage falls back to raw protobuf; incomplete metadata throws', async () => {
    const h = harness();
    baileys.proto = {
      Message: {
        ProtocolMessage: { Type: { CHAT_THEME_SETTING: 34 } },
        ChatThemeSetting: { fromObject: () => ({ settingTimestampMs: 1 }) },
        fromObject: o => ({ ...o }),
        encode: m => ({ finish: () => Buffer.from('ORIG:' + Object.keys(m).join(',')) }),
      },
    };
    await ct.sendChatTheme(h.bot.sock, msg.chat, {
      customImage: { directPath: '/v/x', mediaKey: Buffer.from('k'), fileEncSha256: Buffer.from('e'), fileSha256: Buffer.from('s'), dimLevel: 0.25 },
    });
    assert.strictEqual(h.relayed.length, 1);
    const bytes = Buffer.from(baileys.proto.Message.encode(baileys.proto.Message.fromObject(h.relayed[0][1])).finish());
    const ci = fields(one(fields(one(fields(one(fields(bytes), 12).b), 30).b), 13).b);
    assert.strictEqual(one(ci, 1).b.toString(), '/v/x');
    assert.strictEqual(one(ci, 5).f, 0.25);
    assert.throws(() => ct.encodeThemeSetting({ customImage: { directPath: '/v/x' } }), /Incomplete wallpaper/);
  });

  await check('regression: sendMessage fallbacks include type="media" and themeRoute matches sendChatTheme order', async () => {
    let h = harness({ nativeLib: true });
    await chattheme.execute(h.bot, msg, h.args(['yellow']));
    assert.deepStrictEqual(h.sent[0][2].additionalAttributes, { type: 'media' });
    h = harness({ nativeLib: false });
    await theme.execute(h.bot, msg, h.args(['emerald']));
    assert.deepStrictEqual(h.sent[0][2].additionalAttributes, { type: 'media' });
    const probe = require('../commands/owner/themeprobe');
    h = harness({ nativeLib: true, nativeProto: true });
    await probe.execute(h.bot, msg, h.args([]));
    assert(/Route used: proto/.test(h.replies[0]));
  });

  await check('regression: protoFields inspects non-enumerable prototype properties', () => {
    class HiddenSolid {}
    Object.defineProperty(HiddenSolid.prototype, 'backgroundLightArgb', { value: 0, enumerable: false });
    Object.defineProperty(HiddenSolid.prototype, 'backgroundDarkArgb', { value: 0, enumerable: false });
    Object.defineProperty(HiddenSolid.prototype, 'isDoodleEnabled', { value: false, enumerable: false });
    assert.deepStrictEqual(
      ct.protoFields({ Message: { ChatSolidColorWallpaper: HiddenSolid } }, 'ChatSolidColorWallpaper').sort(),
      ['backgroundDarkArgb', 'backgroundLightArgb', 'isDoodleEnabled']
    );
  });

  await check('audit: conflicting wallpaper oneof / clearTheme fields are rejected', () => {
    assert.throws(() => ct.toThemeSetting({ solidColor: { colorLight: '#FFFF0000' }, defaultWallpaper: { isDoodleEnabled: true } }, {}), /Conflicting chat theme fields/);
    assert.throws(() => ct.toThemeSetting({ solidColor: { colorLight: '#FFFF0000' }, stockImage: { id: 'S1' } }, {}), /Conflicting chat theme fields/);
    assert.throws(() => ct.toThemeSetting({ clearTheme: true, solidColor: { colorLight: '#FFFF0000' } }, {}), /Conflicting chat theme fields/);
    assert.throws(() => ct.toThemeSetting({ clearTheme: true, colorSchemeId: 'Emerald@Minimal' }, {}), /Conflicting chat theme fields/);
    assert.throws(() => ct.encodeThemeSetting({ settingTimestampMs: 1700000000000, solidColor: { colorLight: '#FFFF0000' }, animatedWallpaper: { animatedWallpaperId: 'A1' } }), /Conflicting chat theme fields/);
    // seconds timestamp flagged as warning
    const w = ct.detectThemeWarnings({ settingTimestampMs: 1700000000, colorSchemeId: 'Emerald@Minimal' });
    assert(w.some(x => /seconds, not ms/.test(x)));
    // stockImage encodes cleanly as field 12
    const siBytes = ct.encodeThemeMessage({ settingTimestampMs: 1700000000000, stockImage: { stockImageId: 'STK1', dimLevel: 0.25 } });
    const siDec = ct.decodeThemeMessageWire(siBytes);
    assert.strictEqual(siDec.protocolMessageType, 34);
    assert.deepStrictEqual(siDec.setting.stockImage, { stockImageId: 'STK1', dimLevel: 0.25 });
  });

  await check('diagnostics: decodeEncodedThemeBytes decodes final bytes and chattheme/themeprobe return it to WhatsApp', async () => {
    class RealSolid {}
    Object.assign(RealSolid.prototype, { backgroundLightArgb: null, backgroundDarkArgb: null, isDoodleEnabled: null, doodleLightArgb: null, doodleDarkArgb: null });
    const h = harness({
      nativeLib: true,
      sock: { relayMessage: async (...a) => { h.relayed.push(a); return 'RELAY_RET_ID'; } },
    });
    baileys.jidNormalizedUser = j => String(j).replace(/:\d+(?=@)/, '');
    baileys.proto = {
      Message: {
        ProtocolMessage: { Type: { CHAT_THEME_SETTING: 34 } },
        ChatSolidColorWallpaper: RealSolid,
        ChatThemeSetting: { fromObject: o => o },
        encode: m => ({
          finish: () => m?.protocolMessage?.chatThemeSetting
            ? ct.encodeThemeMessage(m.protocolMessage.chatThemeSetting, m.messageContextInfo)
            : Buffer.alloc(0),
        }),
        decode: buf => {
          const w = ct.decodeThemeMessageWire(buf);
          return {
            messageContextInfo: w.hasMessageContextInfo ? {} : undefined,
            protocolMessage: {
              type: w.protocolMessageType,
              chatThemeSetting: w.setting ? {
                ...w.setting,
                ...(w.setting.solidColor ? {
                  solidColor: {
                    backgroundLightArgb: ct.toArgbNumber(w.setting.solidColor.backgroundLightArgb),
                    backgroundDarkArgb: ct.toArgbNumber(w.setting.solidColor.backgroundDarkArgb),
                    isDoodleEnabled: w.setting.solidColor.isDoodleEnabled,
                    doodleLightArgb: ct.toArgbNumber(w.setting.solidColor.doodleLightArgb),
                    doodleDarkArgb: ct.toArgbNumber(w.setting.solidColor.doodleDarkArgb),
                  },
                } : {}),
              } : null,
            },
          };
        },
      },
    };
    const devMsg = { ...msg, chat: '123:4@s.whatsapp.net' };
    await chattheme.execute(h.bot, devMsg, h.args(['yellow']));
    // target normalized (:4 stripped)
    assert.strictEqual(h.relayed[0][0], '123@s.whatsapp.net');
    assert.strictEqual(h.relayed[0][2].mediaTypeOverride, 'chat_theme');
    assert(Buffer.isBuffer(h.relayed[0][1].messageContextInfo?.messageSecret) && h.relayed[0][1].messageContextInfo.messageSecret.length === 32);
    const replyText = h.replies[0];
    assert(/\[theme-diag\] route=proto/.test(replyText));
    assert(/target=123@s\.whatsapp\.net \(raw=123:4@s\.whatsapp\.net\)/.test(replyText));
    assert(/relayReturn="RELAY_RET_ID"/.test(replyText));
    assert(/additionalAttributes=\{"type":"media"\} mediaTypeOverride=chat_theme/.test(replyText));
    assert(/stanzaAttrs=\{"id":"MSGID","to":"123@s\.whatsapp\.net","type":"media"\}/.test(replyText));
    assert(/bytes=\d+ topFields=\[12:2,35:2\] settingFields=\[1:0,11:2\]/.test(replyText));
    assert(/"backgroundLightArgb":"#FFFFFDE7"/.test(replyText));
    assert(/"backgroundDarkArgb":"#FFF57F17"/.test(replyText));
    assert(/"doodleLightArgb":"#FFFFF59D"/.test(replyText));
    assert(/"doodleDarkArgb":"#FFF9A825"/.test(replyText));
    assert(/"isDoodleEnabled":true/.test(replyText));
    assert(/pmType=34 msgCtx=yes/.test(replyText));

    const probe = require('../commands/owner/themeprobe');
    await probe.execute(h.bot, devMsg, h.args([]));
    const probeReply = h.replies[1];
    assert(/Route used: proto/.test(probeReply));
    assert(/Dry-run yellow \(encoded bytes decoded back\):/.test(probeReply));
    assert(/proto: \{/.test(probeReply));
    assert(/native: \{/.test(probeReply));
    assert(/Last actual send:/.test(probeReply));
    assert(/\[theme-diag\] route=proto/.test(probeReply));
    assert(!/[╭╰│❍]/.test(probeReply));
    delete baileys.jidNormalizedUser;
  });

  console.log(`chatTheme: ${n} checks passed`);
  fsx0.rmSync(ROOT, { recursive: true, force: true });
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
