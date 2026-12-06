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
function harness({ owner = false, nativeProto = false } = {}) {
  const sent = [], relayed = [], replies = [];
  baileys.proto = nativeProto ? {
    Message: {
      ProtocolMessage: { Type: { CHAT_THEME_SETTING: 34 } },
      ChatThemeSetting: { fromObject: o => o },
      ChatSolidColorWallpaper: { fromObject: o => o },
    },
  } : { Message: {} };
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
      assert(/THEMES|BUBBLES|BACKGROUND/.test(h.replies[0])); assert.strictEqual(h.sent.length + h.relayed.length, 0);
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

  console.log(`chatTheme: ${n} checks passed`);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
