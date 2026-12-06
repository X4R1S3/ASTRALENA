'use strict';
// Run: node tests/viewOnce.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'vv-'));
process.env.ASTRALENA_PROJECT_ROOT = root;

const vo = require('../lib/viewOnce');
const autoVV = require('../lib/autoVV');
const baileys = require('../lib/baileys');
const messageStore = require('../lib/messageStore');

const KEY = Buffer.from('k'.repeat(32));
const img = (extra = {}) => ({ imageMessage: { mimetype: 'image/jpeg', mediaKey: KEY, directPath: '/v/x', url: 'https://x', ...extra } });
const wrap = (k, inner) => ({ [k]: { message: inner } });
let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log('  ✓', name); };

(async () => {
  await check('detects every view-once shape, ignores plain media/quotes', () => {
    for (const k of vo.VIEW_ONCE_KEYS) assert(vo.isViewOnceOwn(wrap(k, img())), k);
    assert(vo.isViewOnceOwn(wrap('ephemeralMessage', wrap('viewOnceMessageV2', img()))));
    assert(vo.isViewOnceOwn({ imageMessage: { viewOnce: true } }));
    assert(!vo.isViewOnceOwn(img()));
    const reply = { extendedTextMessage: { text: 'nice', contextInfo: { quotedMessage: wrap('viewOnceMessage', img()) } } };
    assert(vo.isViewOnce(reply) && !vo.isViewOnceOwn(reply));
  });

  await check('revives JSON-mangled media keys', () => {
    const mangled = JSON.parse(JSON.stringify({ message: img() }));
    const fixed = vo.reviveBinary(mangled);
    assert(Buffer.isBuffer(fixed.message.imageMessage.mediaKey));
    assert(vo.isDownloadable(fixed.message.imageMessage));
    assert(!vo.isDownloadable({ mimetype: 'image/jpeg', viewOnce: true }));
  });

  await check('unlockQuoted prefers the complete store copy over the stripped quote', async () => {
    messageStore.saveMessage({ key: { remoteJid: 'g@g.us', id: 'A1' }, message: wrap('viewOnceMessageV2', img()) });
    let seen;
    baileys.downloadMediaMessage = async env => { seen = env; return Buffer.from('PIXELS'); };
    const m = { chat: 'g@g.us', key: {}, contextInfo: { stanzaId: 'A1', quotedMessage: wrap('viewOnceMessageV2', { imageMessage: { mimetype: 'image/jpeg', viewOnce: true } }) } };
    const r = await vo.unlockQuoted({ sock: {} }, m);
    assert.strictEqual(r.type, 'imageMessage');
    assert.strictEqual(r.buffer.toString(), 'PIXELS');
    assert(vo.isDownloadable(vo.findMedia(vo.unwrap(seen.message)).media));
  });

  await check('unlockQuoted reports a missing key instead of crashing', async () => {
    baileys.downloadMediaMessage = async () => { throw new Error('no key'); };
    baileys.downloadContentFromMessage = async () => { throw new Error('no key'); };
    const m = { chat: 'g@g.us', key: {}, contextInfo: { stanzaId: 'ZZ', quotedMessage: wrap('viewOnceMessage', { imageMessage: { viewOnce: true } }) } };
    const r = await vo.unlockQuoted({ sock: {} }, m);
    assert.strictEqual(r.error, 'nokey');
    assert((await vo.unlockQuoted({ sock: {} }, { chat: 'x', contextInfo: {} })).error === 'noquote');
  });

  await check('autovv config: default OFF, per-chat, all, mode', () => {
    autoVV._reset();
    assert.strictEqual(autoVV.isEnabled('c1'), autoVV.DEFAULT_ENABLED);
    autoVV.setChat('c1', true);  assert(autoVV.isEnabled('c1'));
    autoVV.setAll(false);        assert(!autoVV.isEnabled('c1'), 'setAll clears overrides');
    autoVV.setAll(true);         assert(autoVV.isEnabled('c2'));
    autoVV.setChat('c2', false); assert(!autoVV.isEnabled('c2'));
    autoVV.setMode('chat');      assert.strictEqual(autoVV.getMode(), 'chat');
    autoVV.setMode('dm');        assert.strictEqual(autoVV.getMode(), 'dm');
  });

  await check('autovv forwards to the owner DM, once, never on fromMe/quotes', async () => {
    autoVV._reset(); autoVV.setAll(true); autoVV.setMode('dm');
    baileys.downloadMediaMessage = async () => Buffer.from('VID');
    const sent = [];
    const bot = {
      config: { owner: { number: '2349000000000@s.whatsapp.net' } },
      sock: { groupMetadata: async () => ({ subject: 'Crew' }), sendMessage: async () => {} },
      sendMessage: async (jid, c) => sent.push({ jid, c }),
    };
    const msg = { key: { remoteJid: 'g@g.us', id: 'B1', participant: 'u@s.whatsapp.net' }, message: wrap('viewOnceMessageV2', { videoMessage: { mimetype: 'video/mp4', mediaKey: KEY, directPath: '/v', url: 'u' } }) };
    const m = { chat: 'g@g.us', isGroup: true, sender: 'u@s.whatsapp.net' };
    assert.strictEqual(await autoVV.handleAutoVV(bot, m, msg), true);
    assert.strictEqual(sent[0].jid, '2349000000000@s.whatsapp.net');
    assert(sent[0].c.video && /Crew/.test(sent[0].c.caption));
    assert.strictEqual(await autoVV.handleAutoVV(bot, m, msg), false, 'deduped');
    const mine = { ...msg, key: { ...msg.key, id: 'B2', fromMe: true } };
    assert.strictEqual(await autoVV.handleAutoVV(bot, m, mine), false);
    const reply = { key: { remoteJid: 'g@g.us', id: 'B3' }, message: { extendedTextMessage: { text: 'lol', contextInfo: { quotedMessage: msg.message } } } };
    assert.strictEqual(await autoVV.handleAutoVV(bot, m, reply), false);
    assert.strictEqual(sent.length, 1);
  });

  await check('early resend only for enabled chats and only once', () => {
    autoVV._reset(); autoVV.setAll(true);
    let calls = 0;
    const bot = { sock: { requestPlaceholderResend: async () => { calls++; } } };
    const stub = { key: { remoteJid: 'g@g.us', id: 'S1', isViewOnce: true } };
    assert.strictEqual(autoVV.requestEarlyResend(bot, stub), true);
    assert.strictEqual(autoVV.requestEarlyResend(bot, stub), false);
    assert.strictEqual(autoVV.requestEarlyResend({ sock: {} }, stub), false);
  });

  console.log(`viewOnce: ${n} checks passed`);
  fs.rmSync(root, { recursive: true, force: true });
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
