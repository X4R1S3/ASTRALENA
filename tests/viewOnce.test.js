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
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vv-'));
process.env.ASTRALENA_PROJECT_ROOT = root;

const vo = require('../lib/viewOnce');
const autoVV = require('../lib/autoVV');
const baileys = require('../lib/baileys');
const vvCmd = require('../commands/general/vv');
const vvpCmd = require('../commands/general/vvp');

const KEY = Buffer.from('k'.repeat(32));
const img = (extra = {}) => ({ imageMessage: { mimetype: 'image/jpeg', mediaKey: KEY, directPath: '/v/x', url: 'https://x', ...extra } });
const wrap = (k, inner) => ({ [k]: { message: inner } });
const stripped = { imageMessage: { mimetype: 'image/jpeg', viewOnce: true } };
const stream = buf => (async function* () { yield buf; })();
let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log('  ✓', name); };

function fakeBot(extra = {}) {
  const sent = [];
  const sock = { sendMessage: async (jid, content, opts) => { const r = { key: { id: 'S' + sent.length }, message: content }; sent.push({ jid, content, opts }); return r; }, ...extra };
  return { sent, bot: { config: { owner: { number: '2349000000000@s.whatsapp.net' } }, sock, sendMessage: async () => { throw new Error('must not use bot.sendMessage'); } } };
}
function fakeM(quotedMessage, stanzaId, extra = {}) {
  const replies = [];
  return { replies, m: { chat: 'g@g.us', sender: 'u@s.whatsapp.net', key: {}, contextInfo: { stanzaId, quotedMessage }, reply: async t => replies.push(t), ...extra } };
}

(async () => {
  await check('captions are exactly as requested', () => {
    assert.strictEqual(vo.CAPTION_VV, '*DECRYPTED VIA ASTRALENA*');
    assert.strictEqual(vo.CAPTION_AUTO, '*AUTO DECRYPTED VIA ASTRALENA*');
  });

  await check('detects every view-once shape, ignores plain media/quotes', () => {
    for (const k of vo.VIEW_ONCE_KEYS) assert(vo.isViewOnceOwn(wrap(k, img())), k);
    assert(vo.isViewOnceOwn(wrap('ephemeralMessage', wrap('viewOnceMessageV2', img()))));
    assert(vo.isViewOnceOwn({ imageMessage: { viewOnce: true } }));
    assert(!vo.isViewOnceOwn(img()));
    const reply = { extendedTextMessage: { text: 'nice', contextInfo: { quotedMessage: wrap('viewOnceMessage', img()) } } };
    assert(vo.isViewOnce(reply) && !vo.isViewOnceOwn(reply));
  });

  await check('extractViewOnce: image / video / audio, wrappers and bare flag; plain media ignored', () => {
    assert.strictEqual(vo.extractViewOnce(wrap('viewOnceMessageV2', img())).type, 'image');
    assert.strictEqual(vo.extractViewOnce(wrap('viewOnceMessage', { videoMessage: { mediaKey: KEY } })).type, 'video');
    assert.strictEqual(vo.extractViewOnce(wrap('viewOnceMessageV2Extension', { audioMessage: { ptt: true } })).type, 'audio');
    assert.strictEqual(vo.extractViewOnce(wrap('ephemeralMessage', wrap('viewOnceMessageV2', img()))).type, 'image');
    assert.strictEqual(vo.extractViewOnce({ imageMessage: { viewOnce: true } }).type, 'image');
    assert.strictEqual(vo.extractViewOnce(img()), null);
    assert.strictEqual(vo.extractViewOnce({ conversation: 'hi' }), null);
  });

  await check('findQuoted prefers the copy cached on arrival over the stripped quote', () => {
    vo._resetCache();
    vo.remember({ key: { remoteJid: 'g@g.us', id: 'A1' }, message: wrap('viewOnceMessageV2', img()) });
    const { m } = fakeM(wrap('viewOnceMessageV2', stripped), 'A1');
    const f = vo.findQuoted(m);
    assert.strictEqual(f.type, 'image');
    assert(vo.hasKey(f.media), 'the cached copy still has its media key');
  });

  await check('a stripped copy never replaces one that still has the key', () => {
    vo._resetCache();
    vo.remember({ key: { id: 'K1' }, message: wrap('viewOnceMessageV2', img()) });
    vo.remember({ key: { id: 'K1' }, message: wrap('viewOnceMessageV2', stripped) });
    assert(vo.hasKey(vo.findQuoted(fakeM(wrap('viewOnceMessageV2', stripped), 'K1').m).media));
    vo.remember({ key: { id: 'K2' }, message: wrap('viewOnceMessageV2', stripped) });
    vo.remember({ key: { id: 'K2' }, message: wrap('viewOnceMessageV2', img()) });
    assert(vo.hasKey(vo.findQuoted(fakeM(wrap('viewOnceMessageV2', stripped), 'K2').m).media));
  });

  await check('findQuoted falls back to the quoted copy (lenient), and reports no-quote / not-media', () => {
    vo._resetCache();
    assert.strictEqual(vo.findQuoted(fakeM(wrap('viewOnceMessage', img()), 'NOCACHE').m).type, 'image');
    assert.strictEqual(vo.findQuoted(fakeM(img(), 'NOCACHE2').m).type, 'image', 'flag stripped from the quote');
    assert.strictEqual(vo.findQuoted(fakeM({ conversation: 'hi' }, 'T1').m).error, 'not-media');
    assert.strictEqual(vo.findQuoted({ chat: 'x', contextInfo: {} }).error, 'no-quote');
  });

  await check('findQuoted also reads the reply context from the raw message', () => {
    vo._resetCache();
    const raw = { message: { extendedTextMessage: { text: '.vv', contextInfo: { stanzaId: 'R1', quotedMessage: wrap('viewOnceMessageV2', img()) } } } };
    assert.strictEqual(vo.findQuoted({ _raw: raw }).type, 'image');
  });

  await check('download returns the bytes, rejects an empty result', async () => {
    let seen;
    baileys.downloadContentFromMessage = async (media, type) => { seen = { media, type }; return stream(Buffer.from('PIXELS')); };
    const buf = await vo.download({ type: 'image', media: img().imageMessage });
    assert.strictEqual(buf.toString(), 'PIXELS');
    assert.strictEqual(seen.type, 'image');
    baileys.downloadContentFromMessage = async () => stream(Buffer.alloc(0));
    await assert.rejects(() => vo.download({ type: 'image', media: {} }), /empty download/);
  });

  await check('payload() builds image / video / audio messages', () => {
    assert.deepStrictEqual(vo.payload({ type: 'image' }, 'B', 'c'), { image: 'B', caption: 'c' });
    assert.deepStrictEqual(vo.payload({ type: 'video' }, 'B', 'c'), { video: 'B', caption: 'c' });
    const a = vo.payload({ type: 'audio', media: { ptt: true } }, 'B', 'c');
    assert(a.audio === 'B' && a.ptt === true && a.mimetype === 'audio/ogg; codecs=opus' && !('caption' in a));
  });

  await check('.vv sends the decrypted media in the chat with the DECRYPTED caption', async () => {
    vo._resetCache();
    vo.remember({ key: { id: 'V1' }, message: wrap('viewOnceMessageV2', img()) });
    baileys.downloadContentFromMessage = async () => stream(Buffer.from('PIC'));
    const { bot, sent } = fakeBot();
    const { m, replies } = fakeM(wrap('viewOnceMessageV2', stripped), 'V1');
    await vvCmd.execute(bot, m, { prefix: '.' });
    assert.strictEqual(sent.length, 1);
    assert.strictEqual(sent[0].jid, 'g@g.us');
    assert.strictEqual(sent[0].content.image.toString(), 'PIC');
    assert.strictEqual(sent[0].content.caption, '*DECRYPTED VIA ASTRALENA*');
    assert.strictEqual(replies.length, 0);
  });

  await check('.vv on a voice note sends the audio and then the caption as text', async () => {
    vo._resetCache();
    vo.remember({ key: { id: 'V2' }, message: wrap('viewOnceMessageV2', { audioMessage: { mimetype: 'audio/ogg; codecs=opus', ptt: true, mediaKey: KEY, directPath: '/a' } }) });
    baileys.downloadContentFromMessage = async () => stream(Buffer.from('VN'));
    const { bot, sent } = fakeBot();
    await vvCmd.execute(bot, fakeM(wrap('viewOnceMessageV2', { audioMessage: { viewOnce: true } }), 'V2').m, { prefix: '.' });
    assert.strictEqual(sent.length, 2);
    assert(sent[0].content.audio && sent[0].content.ptt === true);
    assert.strictEqual(sent[1].content.text, '*DECRYPTED VIA ASTRALENA*');
  });

  await check('.vv help, not-media and failure messages', async () => {
    vo._resetCache();
    const { bot, sent } = fakeBot();
    let t = fakeM(undefined, undefined); t.m.contextInfo = {};
    await vvCmd.execute(bot, t.m, { prefix: '.' });
    assert(/Reply to a view-once with \.vv/.test(t.replies[0]));
    t = fakeM({ conversation: 'hi' }, 'X1');
    await vvCmd.execute(bot, t.m, { prefix: '.' });
    assert(/not a view-once/.test(t.replies[0]));
    baileys.downloadContentFromMessage = async () => { throw new Error('boom'); };
    t = fakeM(wrap('viewOnceMessage', img()), 'X2');
    await vvCmd.execute(bot, t.m, { prefix: '.' });
    assert(/Reason: boom/.test(t.replies[0]));
    assert.strictEqual(sent.length, 0);
  });

  await check('.vvp sends to the owner DM with the DECRYPTED caption and confirms in chat', async () => {
    vo._resetCache();
    vo.remember({ key: { id: 'P9' }, message: wrap('viewOnceMessageV2', { videoMessage: { mimetype: 'video/mp4', mediaKey: KEY, directPath: '/v' } }) });
    baileys.downloadContentFromMessage = async () => stream(Buffer.from('VID'));
    const { bot, sent } = fakeBot();
    const { m, replies } = fakeM(wrap('viewOnceMessageV2', { videoMessage: { viewOnce: true } }), 'P9');
    await vvpCmd.execute(bot, m, { prefix: '.' });
    assert.strictEqual(sent.length, 1);
    assert.strictEqual(sent[0].jid, '2349000000000@s.whatsapp.net');
    assert.strictEqual(sent[0].content.caption, '*DECRYPTED VIA ASTRALENA*');
    assert(/Sent to your DM/.test(replies[0]));
  });

  await check('view-once TEXT: detected only through a wrapper/flag, never plain text', () => {
    assert.deepStrictEqual(vo.extractViewOnce(wrap('viewOnceMessageV2', { extendedTextMessage: { text: 'secret' } })), { type: 'text', media: { text: 'secret' } });
    assert.strictEqual(vo.extractViewOnce(wrap('viewOnceMessage', { conversation: 'hi' })).media.text, 'hi');
    assert.strictEqual(vo.extractViewOnce({ extendedTextMessage: { text: 'flagged', viewOnce: true } }).type, 'text');
    assert.strictEqual(vo.extractViewOnce({ conversation: 'plain' }), null);
    assert.strictEqual(vo.extractViewOnce({ extendedTextMessage: { text: 'plain' } }, { requireFlag: false }), null);
    assert.strictEqual(vo.extractViewOnce({ extendedTextMessage: { text: 'plain' } }), null);
  });

  await check('.vv decrypts a view-once text with the DECRYPTED caption (no download)', async () => {
    vo._resetCache();
    vo.remember({ key: { id: 'T1' }, message: wrap('viewOnceMessageV2', { extendedTextMessage: { text: 'the secret' } }) });
    baileys.downloadContentFromMessage = async () => { throw new Error('text must not be downloaded'); };
    const { bot, sent } = fakeBot();
    const { m, replies } = fakeM(wrap('viewOnceMessageV2', { extendedTextMessage: {} }), 'T1');
    await vvCmd.execute(bot, m, { prefix: '.' });
    assert.strictEqual(sent.length, 1);
    assert.strictEqual(sent[0].jid, 'g@g.us');
    assert.strictEqual(sent[0].content.text, '*DECRYPTED VIA ASTRALENA*\n\nthe secret');
    assert.strictEqual(replies.length, 0);
  });

  await check('.vv works from the quoted copy alone for text, and .vvp sends it to the owner DM', async () => {
    vo._resetCache();
    const { bot, sent } = fakeBot();
    const q = wrap('viewOnceMessage', { conversation: 'quoted secret' });
    await vvpCmd.execute(bot, fakeM(q, 'T2').m, { prefix: '.' });
    assert.strictEqual(sent[0].jid, '2349000000000@s.whatsapp.net');
    assert.strictEqual(sent[0].content.text, '*DECRYPTED VIA ASTRALENA*\n\nquoted secret');
    const t = fakeM({ extendedTextMessage: { text: 'just a normal text' } }, 'T3');
    await vvCmd.execute(bot, t.m, { prefix: '.' });
    assert(/not a view-once/.test(t.replies[0]), 'plain quoted text is not decrypted');
  });

  await check('autovv forwards a view-once text with the AUTO caption, and does not resend-request it', async () => {
    autoVV._reset(); autoVV.setAll(true); autoVV.setMode('dm');
    const { bot, sent } = fakeBot();
    const msg = { key: { remoteJid: 'g@g.us', id: 'T4' }, message: wrap('viewOnceMessageV2', { extendedTextMessage: { text: 'auto secret' } }) };
    assert.strictEqual(await autoVV.handleAutoVV(bot, { chat: 'g@g.us', sender: 'u@s.whatsapp.net' }, msg), true);
    assert.strictEqual(sent[0].jid, '2349000000000@s.whatsapp.net');
    assert.strictEqual(sent[0].content.text, '*AUTO DECRYPTED VIA ASTRALENA*\n\nauto secret');
    const asked = [];
    const b2 = { sock: { requestPlaceholderResend: async k => { asked.push(k.id); } } };
    assert.strictEqual(autoVV.handleArrival(b2, msg), true);
    await new Promise(r => setTimeout(r, 10));
    assert.deepStrictEqual(asked, []);
  });

  await check('autovv config: default OFF, per-chat, all, mode', () => {
    fs.rmSync(path.join(root, 'database', 'autovv.json'), { force: true });
    autoVV._reset();
    assert.strictEqual(autoVV.isEnabled('c1'), autoVV.DEFAULT_ENABLED);
    autoVV.setChat('c1', true);  assert(autoVV.isEnabled('c1'));
    autoVV.setAll(false);        assert(!autoVV.isEnabled('c1'), 'setAll clears overrides');
    autoVV.setAll(true);         assert(autoVV.isEnabled('c2'));
    autoVV.setChat('c2', false); assert(!autoVV.isEnabled('c2'));
    autoVV.setMode('chat');      assert.strictEqual(autoVV.getMode(), 'chat');
    autoVV.setMode('dm');        assert.strictEqual(autoVV.getMode(), 'dm');
  });

  await check('autovv forwards to the owner DM with the AUTO caption, once, never on fromMe/quotes', async () => {
    autoVV._reset(); autoVV.setAll(true); autoVV.setMode('dm');
    baileys.downloadContentFromMessage = async () => stream(Buffer.from('VID'));
    const { bot, sent } = fakeBot();
    const msg = { key: { remoteJid: 'g@g.us', id: 'B1', participant: 'u@s.whatsapp.net' }, message: wrap('viewOnceMessageV2', { videoMessage: { mimetype: 'video/mp4', mediaKey: KEY, directPath: '/v', url: 'u' } }) };
    const m = { chat: 'g@g.us', isGroup: true, sender: 'u@s.whatsapp.net' };
    assert.strictEqual(await autoVV.handleAutoVV(bot, m, msg), true);
    assert.strictEqual(sent[0].jid, '2349000000000@s.whatsapp.net');
    assert(sent[0].content.video);
    assert.strictEqual(sent[0].content.caption, '*AUTO DECRYPTED VIA ASTRALENA*');
    assert.strictEqual(await autoVV.handleAutoVV(bot, m, msg), false, 'deduped');
    const mine = { ...msg, key: { ...msg.key, id: 'B2', fromMe: true } };
    assert.strictEqual(await autoVV.handleAutoVV(bot, m, mine), false);
    const reply = { key: { remoteJid: 'g@g.us', id: 'B3' }, message: { extendedTextMessage: { text: 'lol', contextInfo: { quotedMessage: msg.message } } } };
    assert.strictEqual(await autoVV.handleAutoVV(bot, m, reply), false);
    assert.strictEqual(sent.length, 1);
  });

  await check('autovv chat mode resends in the same chat, quoting the original', async () => {
    autoVV._reset(); autoVV.setAll(true); autoVV.setMode('chat');
    baileys.downloadContentFromMessage = async () => stream(Buffer.from('PIC'));
    const { bot, sent } = fakeBot();
    const msg = { key: { remoteJid: 'g@g.us', id: 'C1' }, message: wrap('viewOnceMessageV2', img()) };
    assert.strictEqual(await autoVV.handleAutoVV(bot, { chat: 'g@g.us', sender: 'u@s.whatsapp.net' }, msg), true);
    assert.strictEqual(sent[0].jid, 'g@g.us');
    assert.strictEqual(sent[0].content.caption, '*AUTO DECRYPTED VIA ASTRALENA*');
    assert.strictEqual(sent[0].opts.quoted, msg);
    autoVV.setMode('dm');
  });

  await check('autovv that cannot download is retried when the phone resends the message', async () => {
    autoVV._reset(); autoVV.setAll(true); autoVV.setMode('dm');
    let fail = true;
    baileys.downloadContentFromMessage = async () => { if (fail) throw new Error('no key'); return stream(Buffer.from('OK')); };
    const { bot, sent } = fakeBot();
    const msg = { key: { remoteJid: 'g@g.us', id: 'D1' }, message: wrap('viewOnceMessageV2', img()) };
    const m = { chat: 'g@g.us', sender: 'u@s.whatsapp.net' };
    const origErr = console.error; console.error = () => {};
    assert.strictEqual(await autoVV.handleAutoVV(bot, m, msg), false);
    console.error = origErr;
    fail = false;
    assert.strictEqual(await autoVV.handleAutoVV(bot, m, msg), true);
    assert.strictEqual(sent.length, 1);
  });

  await check('early resend fires for every view-once placeholder (autovv on or off), once per message', () => {
    autoVV._reset();
    const bot = { sock: { requestPlaceholderResend: async () => {} } };
    const stub = { key: { remoteJid: 'g@g.us', id: 'S1', isViewOnce: true } };
    assert.strictEqual(autoVV.requestEarlyResend(bot, stub), true);
    assert.strictEqual(autoVV.requestEarlyResend(bot, stub), false);
    assert.strictEqual(autoVV.requestEarlyResend({ sock: {} }, stub), false, 'library without resend support');
  });

  await check('placeholder in a group: asks the phone AND lets antivv act on it, only once', async () => {
    autoVV._reset();
    const asked = [], seen = [];
    const bot = {
      sock: { requestPlaceholderResend: async k => { asked.push(k.id); } },
      messageHandler: { smsg: msg => ({ chat: msg.key.remoteJid, key: msg.key, message: msg.message, type: Object.keys(msg.message)[0], viewOnce: true }) },
      antiSystems: { checkAll: async m => { assert(!autoVV.wasStubHandled(m.key.id), 'antivv must still run on the placeholder itself'); seen.push(m); return true; } },
    };
    const stub = { key: { remoteJid: 'g@g.us', id: 'P1', participant: 'u@s.whatsapp.net', isViewOnce: true } };
    assert.strictEqual(await autoVV.handleStub(bot, stub), true);
    await new Promise(r => setTimeout(r, 10));
    assert.deepStrictEqual(asked, ['P1']);
    assert(vo.isViewOnceOwn(seen[0].message), 'antivv sees a view-once');
    assert(autoVV.wasStubHandled('P1'));
    assert.strictEqual(await autoVV.handleStub(bot, stub), false, 'not twice');
    assert.strictEqual(seen.length, 1);
    const dm = { key: { remoteJid: 'u@s.whatsapp.net', id: 'P2', isViewOnce: true } };
    assert.strictEqual(await autoVV.handleStub(bot, dm), false);
    assert.strictEqual(seen.length, 1);
  });

  await check('placeholder detection: flagged stubs, and content-less messages without a stub type', () => {
    assert(autoVV.isViewOnceStub({ key: { id: 'a', isViewOnce: true } }));
    assert(autoVV.isViewOnceStub({ key: { id: 'b' } }), 'fork that does not set the flag');
    assert(!autoVV.isViewOnceStub({ key: { id: 'c' }, messageStubType: 2 }), 'undecryptable messages are not view-once');
    assert(!autoVV.isViewOnceStub({ key: { id: 'd', fromMe: true, isViewOnce: true } }));
    assert(!autoVV.isViewOnceStub({ key: { id: 'e' }, message: { conversation: 'x' } }));
  });

  await check('antivv only acts on placeholders WhatsApp flagged as view-once', async () => {
    autoVV._reset();
    const seen = [];
    const bot = { sock: { requestPlaceholderResend: async () => {} },
      messageHandler: { smsg: msg => ({ key: msg.key, message: msg.message }) },
      antiSystems: { checkAll: async m => { seen.push(m); return true; } } };
    await autoVV.handleStub(bot, { key: { remoteJid: 'g@g.us', id: 'U1' } });
    assert.strictEqual(seen.length, 0);
    await autoVV.handleStub(bot, { key: { remoteJid: 'g@g.us', id: 'U2', isViewOnce: true } });
    assert.strictEqual(seen.length, 1);
  });

  await check('a view-once that arrives without its media key triggers the phone resend', () => {
    autoVV._reset();
    const asked = [];
    const bot = { sock: { requestPlaceholderResend: async k => { asked.push(k.id); } } };
    const strippedMsg = { key: { remoteJid: 'g@g.us', id: 'ST1' }, message: wrap('viewOnceMessageV2', stripped) };
    assert.strictEqual(autoVV.handleArrival(bot, strippedMsg), true);
    const full = { key: { remoteJid: 'g@g.us', id: 'ST2' }, message: wrap('viewOnceMessageV2', img()) };
    assert.strictEqual(autoVV.handleArrival(bot, full), true);
    assert.strictEqual(autoVV.handleArrival(bot, { key: { id: 'P' }, message: { conversation: 'x' } }), false);
    return new Promise(r => setTimeout(() => { assert.deepStrictEqual(asked, ['ST1'], 'only the key-less one is re-requested'); r(); }, 10));
  });

  console.log(`viewOnce: ${n} checks passed`);
  fs.rmSync(root, { recursive: true, force: true });
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
