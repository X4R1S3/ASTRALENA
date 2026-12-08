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
const vault = require('../lib/viewOnceVault');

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

  await check('early resend fires for every view-once placeholder (autovv on or off), once per message', () => {
    autoVV._reset();                                   // autovv is OFF by default here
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
    // DMs: resend only, no group moderation
    const dm = { key: { remoteJid: 'u@s.whatsapp.net', id: 'P2', isViewOnce: true } };
    assert.strictEqual(await autoVV.handleStub(bot, dm), false);
    assert.strictEqual(seen.length, 1);
  });

  await check('resend result is reported precisely (unsupported / timeout / ok)', async () => {
    assert.strictEqual((await vo.requestMissingMedia({}, { id: 'a', remoteJid: 'g' }, ['g'])).reason, 'unsupported');
    const quiet = { requestPlaceholderResend: async () => {}, ev: { on() {}, off() {} } };
    assert.strictEqual((await vo.requestMissingMedia(quiet, { id: 'b', remoteJid: 'g' }, ['g'], 40)).reason, 'timeout');
    // the phone answers through messages.upsert
    let listener;
    const live = { ev: { on: (n, f) => { if (n === 'messages.upsert') listener = f; }, off() {} },
      requestPlaceholderResend: async () => { setTimeout(() => listener({ messages: [{ key: { remoteJid: 'g', id: 'c' }, message: wrap('viewOnceMessageV2', img()) }] }), 10); } };
    const r = await vo.requestMissingMedia(live, { id: 'c', remoteJid: 'g' }, ['g'], 500);
    assert.strictEqual(r.reason, 'ok'); assert(vo.isDownloadable(vo.findMedia(vo.unwrap(r.envelope.message)).media));
    const boom = { requestPlaceholderResend: async () => { throw new Error('offline'); }, ev: { on() {}, off() {} } };
    assert.strictEqual((await vo.requestMissingMedia(boom, { id: 'd', remoteJid: 'g' }, ['g'])).reason, 'error');
  });

  await check('.vv recovers a placeholder whose original only arrives after the resend', async () => {
    baileys.downloadMediaMessage = async () => Buffer.from('LATE');
    let listener;
    const sock = { ev: { on: (n, f) => { if (n === 'messages.upsert') listener = f; }, off() {} },
      requestPlaceholderResend: async () => { setTimeout(() => listener({ messages: [{ key: { remoteJid: 'g@g.us', id: 'L1' }, message: wrap('viewOnceMessageV2', img()) }] }), 10); } };
    const m = { chat: 'g@g.us', key: {}, contextInfo: { stanzaId: 'L1', quotedMessage: wrap('viewOnceMessageV2', { imageMessage: { mimetype: 'image/jpeg', viewOnce: true } }) } };
    const r = await vo.unlockQuoted({ sock }, m);
    assert.strictEqual(r.buffer.toString(), 'LATE');
  });

  await check('failure message tells the user the real reason', async () => {
    baileys.downloadMediaMessage = async () => { throw new Error('x'); };
    baileys.downloadContentFromMessage = async () => { throw new Error('x'); };
    const quiet = { requestPlaceholderResend: async () => {}, ev: { on() {}, off() {} } };
    const m = { chat: 'g@g.us', key: {}, contextInfo: { stanzaId: 'T9', quotedMessage: wrap('viewOnceMessageV2', { imageMessage: { viewOnce: true } }) } };
    const r = await vo.unlockQuoted({ sock: quiet }, m);
    assert.strictEqual(r.resend, 'timeout');
    assert(!/[╭╰│]/.test(vo.errorBox(r)), 'plain text, no frame');
  });

  await check('original is found by message ID even when the chat JID form differs (LID vs phone)', async () => {
    vault._reset();
    messageStore.saveMessage({ key: { remoteJid: '9988@lid', id: 'LID1', fromMe: false }, message: wrap('viewOnceMessageV2', img()) });
    baileys.downloadMediaMessage = async () => Buffer.from('BYID');
    const m = { chat: '2349@s.whatsapp.net', key: { remoteJid: '2349@s.whatsapp.net' }, contextInfo: { stanzaId: 'LID1', quotedMessage: wrap('viewOnceMessageV2', { imageMessage: { viewOnce: true } }) } };
    const r = await vo.unlockQuoted({ sock: {} }, m);
    assert.strictEqual(r.buffer.toString(), 'BYID');
  });

  await check('vault keeps the most complete copy and finds it by ID', () => {
    vault._reset();
    const poor = { key: { id: 'V1', remoteJid: 'g' }, message: wrap('viewOnceMessageV2', { imageMessage: { mimetype: 'image/jpeg', viewOnce: true } }) };
    const rich = { key: { id: 'V1', remoteJid: 'g' }, message: wrap('viewOnceMessageV2', img()) };
    assert.strictEqual(vault.remember(rich), true);
    assert.strictEqual(vault.remember(poor), false, 'a stripped copy never replaces a complete one');
    assert.strictEqual(vault.find('V1'), rich);
    assert.strictEqual(vault.remember({ key: { id: 'N1' }, message: { conversation: 'hi' } }), false, 'plain messages are ignored');
    assert.strictEqual(vault.remember({ key: { id: 'D1' }, message: { imageMessage: { viewOnce: true, mediaKey: KEY, directPath: '/x' } } }), true, 'direct viewOnce flag');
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

  await check('a view-once that arrives already stripped triggers the resend and is kept', () => {
    autoVV._reset(); vault._reset();
    const asked = [];
    const bot = { sock: { requestPlaceholderResend: async k => { asked.push(k.id); } } };
    const stripped = { key: { remoteJid: 'g@g.us', id: 'ST1' }, message: wrap('viewOnceMessageV2', { imageMessage: { mimetype: 'image/jpeg', viewOnce: true } }) };
    assert.strictEqual(autoVV.handleArrival(bot, stripped), true);
    assert.strictEqual(vault.find('ST1'), stripped);
    const full = { key: { remoteJid: 'g@g.us', id: 'ST2' }, message: wrap('viewOnceMessageV2', img()) };
    assert.strictEqual(autoVV.handleArrival(bot, full), true);
    assert.strictEqual(autoVV.handleArrival(bot, { key: { id: 'P' }, message: { conversation: 'x' } }), false);
    return new Promise(r => setTimeout(() => { assert.deepStrictEqual(asked, ['ST1'], 'only the stripped one is re-requested'); r(); }, 10));
  });

  console.log(`viewOnce: ${n} checks passed`);
  fs.rmSync(root, { recursive: true, force: true });
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
