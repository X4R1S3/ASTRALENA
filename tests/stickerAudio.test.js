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
const { execFileSync } = require('child_process');

const sa = require('../lib/stickerAudio');
const baileys = require('../lib/baileys');
const saudioCmd = require('../commands/media/saudio');

let hasFfmpeg = true;
try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); } catch { hasFfmpeg = false; }

let n = 0;
const check = async (name, fn, { needsFfmpeg = false } = {}) => {
  if (needsFfmpeg && !hasFfmpeg) { console.log('  - skipped (no ffmpeg):', name); return; }
  await fn(); n++; console.log('  ✓', name);
};

const msg = { chat: '123@s.whatsapp.net', sender: '456@s.whatsapp.net', key: { id: 'c' } };
const mkArgs = (list, replies, prefix = '.') => Object.assign([...list], { reply: async t => replies.push(t), prefix });
const mkBot = sent => ({ prefix: '.', sock: { sendMessage: async (...a) => sent.push(a) } });

(async () => {
  await check('help lists every workflow when nothing is replied', async () => {
    const replies = [];
    await saudioCmd.execute(mkBot([]), msg, mkArgs([], replies));
    assert(/saudio add/.test(replies[0]) && /saudio push/.test(replies[0]) && /audio-url/.test(replies[0]));
  });

  await check('add sticker + add audio + push sends both together (native path)', async () => {
    sa.drafts.clear();
    const sent = [], replies = [];
    const sticker = { mtype: 'stickerMessage', message: { stickerMessage: {} }, download: async () => Buffer.from('RIFF-sticker-webp') };
    const audio = { mtype: 'audioMessage', message: { audioMessage: {} }, download: async () => Buffer.from('OggS-audio') };
    await saudioCmd.execute(mkBot(sent), { ...msg, quoted: sticker }, mkArgs(['add'], replies));
    await saudioCmd.execute(mkBot(sent), { ...msg, quoted: audio }, mkArgs(['add'], replies));
    assert(/Saved sticker and audio/.test(replies[1]));
    await saudioCmd.execute(mkBot(sent), msg, mkArgs(['push'], replies));
    assert.strictEqual(sent.length, 1);
    assert(sent[0][1].sticker.equals(Buffer.from('RIFF-sticker-webp')));
    assert(/^data:audio\/ogg;base64,/.test(sent[0][1].stickerAudio.url));
    assert.strictEqual(sa.drafts.size, 0);
  });

  await check('push without both parts, and add of other media, are rejected', async () => {
    sa.drafts.clear();
    const replies = [];
    await saudioCmd.execute(mkBot([]), msg, mkArgs(['push'], replies));
    assert(/Add both/.test(replies[0]));
    const image = { mtype: 'imageMessage', message: { imageMessage: {} }, download: async () => Buffer.from('i') };
    await saudioCmd.execute(mkBot([]), { ...msg, quoted: image }, mkArgs(['add'], replies));
    assert(/only accepts/.test(replies[1]));
  });

  await check('drafts are isolated per chat + sender', async () => {
    sa.drafts.clear();
    const st = { mtype: 'stickerMessage', message: { stickerMessage: {} }, download: async () => Buffer.from('S') };
    await sa.addDraftMedia({ chat: 'a', sender: 'u1' }, st);
    assert(!sa.drafts.get(sa.draftKey({ chat: 'a', sender: 'u2' })));
  });

  await check('audio URL guard blocks private hosts and non-http', () => {
    for (const bad of ['http://localhost/a.mp3', 'http://127.0.0.1/a', 'http://192.168.1.5/a', 'http://10.0.0.1/a', 'http://169.254.169.254/x', 'file:///etc/passwd', 'ftp://x/a', 'nope'])
      assert.throws(() => sa.assertPublicUrl(bad), bad);
    assert.doesNotThrow(() => sa.assertPublicUrl('https://example.com/sound.ogg'));
  });

  await check('native fallback when the proto lacks sticker audio', async () => {
    baileys.proto = { Message: { StickerMessage: { fromObject: () => ({}) } } };
    assert.strictEqual(sa.protoSupportsStickerAudio(), false);
    const sent = [];
    await sa.sendStickerAudio({ sendMessage: async (...a) => sent.push(a) }, 'j', { sticker: Buffer.from('s'), stickerAudio: { url: 'data:audio/ogg;base64,AA==' } }, { quoted: 1 });
    assert(sent[0][1].stickerAudio && sent[0][2].quoted === 1);
  });

  await check('builds stickerMessage.audioMessage itself when the proto supports it', async () => {
    baileys.proto = { Message: { StickerMessage: { fromObject: o => o } } };
    baileys.prepareWAMessageMedia = async c => c.sticker ? { stickerMessage: { mimetype: 'image/webp' } } : { audioMessage: { ptt: true, mimetype: 'audio/ogg; codecs=opus' } };
    let gen, relayed;
    baileys.generateWAMessageFromContent = (jid, content, opts) => { gen = { jid, content, opts }; return { key: { id: 'ID1' }, message: content }; };
    const sock = { user: { id: 'bot@s.whatsapp.net' }, waUploadToServer: async () => {}, relayMessage: async (j, m, o) => { relayed = { j, m, o }; }, sendMessage: async () => { throw new Error('should not use native'); } };
    await sa.sendStickerAudio(sock, '123@g.us', { sticker: Buffer.from('s'), stickerAudio: { url: 'data:audio/ogg;base64,T2dnUw==' } }, { quoted: { key: 'q' } });
    assert.strictEqual(gen.content.stickerMessage.audioMessage.ptt, true);
    assert.strictEqual(relayed.o.messageId, 'ID1');
    assert.deepStrictEqual(gen.opts.quoted, { key: 'q' });
  });

  await check('video saudio extracts WhatsApp-compatible mono 48k Opus/Ogg', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sa-test-'));
    try {
      const vid = path.join(dir, 'in.mp4');
      execFileSync('ffmpeg', ['-y', '-f', 'lavfi', '-i', 'color=c=blue:s=320x240:d=1.2', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=1.2', '-c:v', 'libx264', '-c:a', 'aac', '-shortest', vid], { stdio: 'ignore' });
      const payload = await sa.createStickerAudioPayload({ mtype: 'videoMessage', message: { videoMessage: {} }, download: async () => fs.readFileSync(vid) });
      const ogg = Buffer.from(payload.stickerAudio.url.split(',')[1], 'base64');
      const out = path.join(dir, 'o.ogg'); fs.writeFileSync(out, ogg);
      const s = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=codec_name,sample_rate,channels', '-of', 'json', out], { encoding: 'utf8' })).streams[0];
      assert.strictEqual(ogg.subarray(0, 4).toString(), 'OggS');
      assert.deepStrictEqual([s.codec_name, s.sample_rate, s.channels], ['opus', '48000', 1]);
      assert(payload.stickerBuffer.subarray(0, 4).toString() === 'RIFF');
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }, { needsFfmpeg: true });

  console.log(`stickerAudio: ${n} checks passed`);
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
