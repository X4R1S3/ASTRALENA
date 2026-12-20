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

let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log('  ✓', name); };

const msg = { chat: '123@s.whatsapp.net', sender: '1@s.whatsapp.net', key: { id: 't' } };
function harness({ owner = false, nativeProto = false, encodeProto = false } = {}) {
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
      else if (wire === 5) { out.push({ field, f: buf.readFloatLE(o) }); o += 4; }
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
    assert.deepStrictEqual([one(solid, 1).b.toString(), one(solid, 2).b.toString(), one(solid, 3).v], ['#FFE8F5E9', '#FF04120D', 1n]);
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
    assert.strictEqual(message.protocolMessage.type, 34);
    // the library's encoder is now hooked: our message encodes to the raw bytes...
    const bytes = Buffer.from(baileys.proto.Message.encode(message).finish());
    const st = fields(one(fields(one(fields(bytes), 12).b), 30).b);
    assert.strictEqual(one(st, 3).b.toString(), 'Emerald@Minimal');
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
    assert.strictEqual(one(fields(one(st, 11).b), 1).b.toString(), '#FFE8F5E9');
  });

  await check('replies are plain text: no box frames anywhere', async () => {
    for (const c of [theme, chattheme, bubble, background, testwp, wpids]) {
      for (const a of [['list'], ['nope'], []]) {
        const h = harness(); await c.execute(h.bot, msg, h.args(a));
        for (const r of h.replies) assert(!/[╭╰│❍]/.test(r), `${c.name}: ${r}`);
      }
    }
  });

  console.log(`chatTheme: ${n} checks passed`);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
