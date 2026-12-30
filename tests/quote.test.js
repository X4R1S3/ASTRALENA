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

const testRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'astralena-quote-test-'));
process.env.ASTRALENA_PROJECT_ROOT = testRoot;

const command = require('../commands/fun/quote');
const quotedCommand = require('../commands/general/quoted');
const renderer = require('../lib/quoteRenderer');
const { CAPTION } = require('../lib/captionEngine');

const realQuoteSticker = renderer.quoteSticker;
const realQuoteImage = renderer.quoteImage;
let stickerOptions;
let imageOptions;
renderer.quoteSticker = async options => { stickerOptions = options; return Buffer.from('sticker'); };
renderer.quoteImage = async options => { imageOptions = options; return Buffer.from('image'); };

function fixture({ quoted = true, nested = false } = {}) {
  const chat = '15550000000@s.whatsapp.net';
  const replies = [];
  const sent = [];
  const m = {
    chat,
    isGroup: false,
    key: { remoteJid: chat, id: 'command-id' },
    _raw: { key: { remoteJid: chat, id: 'command-id' } },
    contextInfo: { participant: chat },
    ...(quoted ? {
      quoted: {
        key: { remoteJid: chat, id: 'quoted-id', participant: chat },
        text: 'A thought worth keeping.',
        message: nested ? {
          extendedTextMessage: {
            text: 'A thought worth keeping.',
            contextInfo: {
              stanzaId: 'original-id',
              participant: '15551111111@s.whatsapp.net',
              quotedMessage: { conversation: 'The original message.' },
            },
          },
        } : { conversation: 'A thought worth keeping.' },
      },
    } : {}),
    async reply(text) { replies.push(String(text)); },
  };
  const sock = {
    async profilePictureUrl() { return 'https://pps.whatsapp.net/avatar.jpg'; },
    async sendMessage(jid, content, options) { sent.push({ jid, content, options }); },
  };
  return { m, sock, replies, sent };
}

async function run() {
  let h = fixture({ quoted: false });
  await command.execute(h.sock, h.m, [], 'quote');
  assert.match(h.replies[0], /\.quote/);
  assert.match(h.replies[0], /quote sticker/);

  h = fixture({ quoted: false });
  const noPrefixArgs = [];
  noPrefixArgs.prefix = null;
  await command.execute(h.sock, h.m, noPrefixArgs, 'q');
  assert.match(h.replies[0], /• q — create a quote sticker/);
  assert.doesNotMatch(h.replies[0], /\.q/);

  h = fixture();
  await command.execute(h.sock, h.m, ['unexpected'], 'q');
  assert.match(h.replies[0], /\.q/);

  h = fixture();
  await command.execute(h.sock, h.m, [], 'q');
  assert.strictEqual(h.sent.length, 1);
  assert.deepStrictEqual(h.sent[0].content, { sticker: Buffer.from('sticker') });
  assert.strictEqual(h.sent[0].jid, h.m.chat);
  assert.strictEqual(h.sent[0].options.quoted, h.m._raw);
  assert.strictEqual(stickerOptions.text, 'A thought worth keeping.');
  assert.strictEqual(stickerOptions.name, 'User');
  assert.strictEqual(stickerOptions.avatar, 'https://pps.whatsapp.net/avatar.jpg');
  assert.strictEqual(stickerOptions.backgroundColor, '#FFFFFF');

  h = fixture();
  h.m.isGroup = true;
  h.m.chat = '120363000000000000@g.us';
  h.m.contextInfo = {
    participant: '99001@lid',
    participantAlt: '15550000000@s.whatsapp.net',
  };
  h.m.quoted.key.remoteJid = h.m.chat;
  h.m.quoted.key.participant = '99001@lid';
  h.sock.signalRepository = {
    lidMapping: { async getPNForLID() { return '15550000000@s.whatsapp.net'; } },
  };
  const photoLookups = [];
  h.sock.profilePictureUrl = async jid => {
    photoLookups.push(jid);
    if (jid.endsWith('@lid')) throw new Error('LID has no picture URL');
    return 'https://pps.whatsapp.net/alice.jpg';
  };
  h.sock.groupMetadata = async () => ({
    participants: [{ id: '15550000000@s.whatsapp.net', notify: 'Alice Example' }],
  });
  await command.execute(h.sock, h.m, [], 'quote');
  assert.strictEqual(stickerOptions.name, 'Alice Example');
  assert.strictEqual(stickerOptions.avatar, 'https://pps.whatsapp.net/alice.jpg');
  assert(photoLookups.includes('15550000000@s.whatsapp.net'));

  h = fixture();
  await command.execute(h.sock, h.m, ['image'], 'quote');
  assert.strictEqual(h.sent.length, 1);
  assert.strictEqual(h.sent[0].content.image.toString(), 'image');
  assert.strictEqual(h.sent[0].content.mimetype, 'image/jpeg');
  assert.strictEqual(h.sent[0].content.caption, CAPTION);
  assert.strictEqual(imageOptions.text, 'A thought worth keeping.');

  h = fixture({ nested: true });
  await command.execute(h.sock, h.m, ['r'], 'quote');
  assert.strictEqual(stickerOptions.replyMessage.text, 'The original message.');
  assert.strictEqual(stickerOptions.replyMessage.name, 'User');

  h = fixture();
  h.m.quoted.text = 'x'.repeat(4097);
  h.m.quoted.message.conversation = h.m.quoted.text;
  await command.execute(h.sock, h.m, [], 'quote');
  assert.match(h.replies[0], /4096 characters/);
  assert.strictEqual(h.sent.length, 0);

  h = fixture({ quoted: false });
  await command.execute(h.sock, h.m, [], 'motivation');
  assert.match(h.replies[0], /MOTIVATION/);

  assert.strictEqual(command.name, 'quote');
  assert(command.aliases.includes('q'));
  assert(!quotedCommand.aliases.includes('q'));
  assert(!quotedCommand.aliases.includes('quote'));

  renderer.quoteSticker = realQuoteSticker;
  renderer.quoteImage = realQuoteImage;
  const sharp = require('sharp');
  const sticker = await renderer.quoteSticker({
    text: 'A local quote sticker.', name: 'Astralena', backgroundColor: '#FFFFFF',
  });
  const stickerInfo = await sharp(sticker).metadata();
  assert.strictEqual(stickerInfo.format, 'webp');
  assert.deepStrictEqual([stickerInfo.width, stickerInfo.height], [512, 512]);

  const originalFetch = global.fetch;
  let avatarFetches = 0;
  const avatarPng = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#336699' } }).png().toBuffer();
  global.fetch = async () => {
    avatarFetches++;
    if (avatarFetches === 1) return new Response(null, { status: 302, headers: { location: 'https://mmg.whatsapp.net/avatar.jpg' } });
    return new Response(avatarPng, { status: 200, headers: { 'content-type': 'image/png' } });
  };
  try {
    const withAvatar = await renderer.quoteSticker({
      text: 'Avatar test.', name: 'Alice', avatar: 'https://pps.whatsapp.net/avatar.jpg', backgroundColor: '#FFFFFF',
    });
    assert.strictEqual((await sharp(withAvatar).metadata()).format, 'webp');
    assert.strictEqual(avatarFetches, 2);
  } finally {
    global.fetch = originalFetch;
  }

  const image = await renderer.quoteImage({
    text: 'A quote image.', name: 'Astralena',
    replyMessage: { name: 'Someone', text: 'The original message.' },
    backgroundColor: '#FFFFFF',
  });
  const imageInfo = await sharp(image).metadata();
  assert.strictEqual(imageInfo.format, 'jpeg');
  assert.strictEqual(imageInfo.width, 1200);

  console.log('quote: 15 checks passed (names, avatar fallback, WebP and JPEG rendering)');
}

run().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  renderer.quoteSticker = realQuoteSticker;
  renderer.quoteImage = realQuoteImage;
  fs.rmSync(testRoot, { recursive: true, force: true });
});
