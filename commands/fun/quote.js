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

const { CAPTION } = require('../../lib/captionEngine');
const store = require('../../lib/messageStore');
const renderer = require('../../lib/quoteRenderer');
const { getProfilePictureUrl } = require('../../lib/lookupTarget');

const MOTIVATION_QUOTES = [
  'The only way to do great work is to love what you do. — Steve Jobs',
  'In the middle of difficulty lies opportunity. — Albert Einstein',
  'It does not matter how slowly you go as long as you do not stop. — Confucius',
  'Success is not final, failure is not fatal. — Winston Churchill',
  "Believe you can and you're halfway there. — Theodore Roosevelt",
];
const VALID_FLAGS = new Set(['r', '--reply', 'image', 'img', '--image']);

function unwrapContent(message) {
  let content = message?.message || message || {};
  const wrappers = ['ephemeralMessage', 'viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension', 'documentWithCaptionMessage'];
  for (let depth = 0; depth < 6; depth++) {
    const nested = wrappers.map(key => content?.[key]?.message).find(Boolean);
    if (!nested) break;
    content = nested;
  }
  return content || {};
}

function messageText(message) {
  const content = unwrapContent(message);
  if (typeof content.conversation === 'string') return content.conversation;
  for (const part of Object.values(content)) {
    if (!part || typeof part !== 'object') continue;
    for (const key of ['text', 'caption', 'contentText', 'selectedDisplayText', 'title']) {
      if (typeof part[key] === 'string') return part[key];
    }
  }
  return '';
}

function messageContext(message) {
  const content = unwrapContent(message);
  if (content.contextInfo?.quotedMessage) return content.contextInfo;
  for (const part of Object.values(content)) {
    if (part?.contextInfo?.quotedMessage) return part.contextInfo;
  }
  return null;
}

function normalizeJid(value) {
  return String(value || '').replace(/:[0-9]+@/, '@').toLowerCase();
}

function isDisplayName(value, jids = []) {
  const name = String(value || '').trim();
  if (!name || name.length > 128 || /^(?:\+?[\d\s().-]+)$/.test(name)) return false;
  return !jids.some(jid => normalizeJid(jid) === normalizeJid(name));
}

function contactName(sock, jids) {
  const contacts = sock?.store?.contacts;
  if (!contacts) return null;
  const values = contacts instanceof Map ? [...contacts.entries()] : Object.entries(contacts);
  for (const jid of jids) {
    const key = normalizeJid(jid);
    const direct = contacts instanceof Map ? contacts.get(key) || contacts.get(jid) : contacts[key] || contacts[jid];
    const name = typeof direct === 'string' ? direct : direct?.name || direct?.notify || direct?.verifiedName || direct?.pushName;
    if (isDisplayName(name, jids)) return String(name).trim().slice(0, 128);
  }
  const wanted = new Set(jids.map(normalizeJid).filter(Boolean));
  for (const [, contact] of values) {
    const ids = [contact?.id, contact?.jid, contact?.phoneNumber, contact?.lid].map(normalizeJid);
    if (!ids.some(id => wanted.has(id))) continue;
    const name = contact?.name || contact?.notify || contact?.verifiedName || contact?.pushName;
    if (isDisplayName(name, jids)) return String(name).trim().slice(0, 128);
  }
  return null;
}

async function resolveDisplayName(sock, m, sender, stored, extraName) {
  const jids = [...new Set([
    sender,
    m.contextInfo?.participant,
    m.contextInfo?.participantAlt,
    m.quoted?.key?.participant,
    stored?.key?.participant,
  ].filter(Boolean))];
  const candidates = [stored?.pushName, stored?.pushname, extraName, contactName(sock, jids)];
  for (const candidate of candidates) {
    if (isDisplayName(candidate, jids)) return String(candidate).trim().slice(0, 128);
  }

  if (m.isGroup && typeof sock?.groupMetadata === 'function') {
    try {
      const metadata = await sock.groupMetadata(m.chat);
      const wanted = new Set(jids.map(normalizeJid).filter(Boolean));
      const participant = (metadata?.participants || []).find(entry =>
        [entry.id, entry.jid, entry.phoneNumber, entry.lid].some(value => wanted.has(normalizeJid(value)))
      );
      const name = participant?.notify || participant?.name || participant?.verifiedName || participant?.pushName || participant?.displayName;
      if (isDisplayName(name, jids)) return String(name).trim().slice(0, 128);
    } catch {}
  }

  const cache = global.pushNameCache;
  if (cache?.get) {
    for (const jid of jids) {
      const name = cache.get(jid) || cache.get(normalizeJid(jid)) || cache.get(String(jid).split('@')[0].split(':')[0]);
      if (isDisplayName(name, jids)) return String(name).trim().slice(0, 128);
    }
  }
  return 'User';
}

async function originalReply(sock, m, directStored) {
  const quoted = m.quoted;
  const candidates = [
    directStored?.message,
    quoted?.message,
    quoted?.msg,
  ];
  let context = candidates.map(messageContext).find(Boolean);
  if (!context?.quotedMessage) {
    throw new Error('The original reply is unavailable in the stored message history.');
  }

  const originalText = messageText(context.quotedMessage);
  if (!originalText.trim()) throw new Error('The original replied message has no text or caption to display.');
  if (originalText.length > 4096) throw new Error('The original replied text must be 4096 characters or fewer.');

  const nestedStored = context.stanzaId
    ? store.getMessage({ remoteJid: context.remoteJid || m.chat, id: context.stanzaId })
    : null;
  const sender = context.participant || context.participantAlt || nestedStored?.key?.participant;
  return {
    name: await resolveDisplayName(sock, m, sender, nestedStored, context.pushName),
    text: originalText,
  };
}

function usage(prefix, cmdName = 'quote') {
  const commandPrefix = prefix === undefined ? '.' : (!prefix || String(prefix).toLowerCase() === 'null' ? '' : String(prefix));
  const command = `${commandPrefix}${cmdName || 'quote'}`;
  return [
    'Reply to a text message or caption, then use:',
    '',
    `• ${command} — create a quote sticker`,
    `• ${command} r — include the message it replied to`,
    `• ${command} image — create a quote image`,
    `• ${command} r image — image with the original reply`,
  ].join('\n');
}

module.exports = {
  name: 'quote',
  aliases: ['q', 'quotes', 'motivation'],
  category: 'fun',
  reactions: { start: '🌸' },
  description: 'Turn a replied text message into a quote sticker or image',
  usage: 'Reply to text: quote [r] [image]',

  async execute(sock, m, args = [], cmdName = 'quote') {
    const flags = (Array.isArray(args) ? args : [])
      .map(value => String(value).trim().toLowerCase())
      .filter(Boolean);

    if (!m.quoted?.message && !m.quoted?.msg && typeof m.quoted?.text !== 'string') {
      if ((cmdName === 'motivation' || cmdName === 'quotes') && flags.length === 0) {
        const quote = MOTIVATION_QUOTES[Math.floor(Math.random() * MOTIVATION_QUOTES.length)];
        return m.reply(`*MOTIVATION*\n\n💬 ${quote}`);
      }
      return m.reply(usage(args.prefix, cmdName));
    }
    if (flags.some(flag => !VALID_FLAGS.has(flag))) return m.reply(usage(args.prefix, cmdName));

    const text = messageText(m.quoted.message || m.quoted.msg) || m.quoted.text || m.quoted.caption || '';
    if (!text.trim()) return m.reply('Reply to a message containing text or a caption.');
    if (text.length > 4096) return m.reply('Quoted text must be 4096 characters or fewer.');

    try {
      const directStored = m.quoted.key ? store.getMessage(m.quoted.key) : null;
      const includeReply = flags.some(flag => flag === 'r' || flag === '--reply');
      const asImage = flags.some(flag => ['image', 'img', '--image'].includes(flag));
      const replyMessage = includeReply ? await originalReply(sock, m, directStored) : undefined;
      const sender = m.contextInfo?.participant || m.contextInfo?.participantAlt || m.quoted.key?.participant || (!m.isGroup ? m.chat : null);
      const name = await resolveDisplayName(sock, m, sender, directStored, m.quoted.pushName);
      let avatar;
      const photoJids = [...new Set([
        sender,
        m.contextInfo?.participantAlt,
        m.contextInfo?.participant,
        m.quoted.key?.participant,
      ].filter(Boolean))];
      for (const jid of photoJids) {
        avatar = await getProfilePictureUrl({ sock }, jid).catch(() => undefined);
        if (avatar) break;
      }
      const backgroundColor = '#FFFFFF';
      const options = { text, name, avatar, replyMessage, backgroundColor };
      const image = asImage ? await renderer.quoteImage(options) : await renderer.quoteSticker(options);

      if (asImage) {
        return await sock.sendMessage(m.chat, {
          image,
          mimetype: 'image/jpeg',
          caption: CAPTION,
        }, { quoted: m._raw || m });
      }
      return await sock.sendMessage(m.chat, { sticker: image }, { quoted: m._raw || m });
    } catch (error) {
      const message = String(error?.message || 'Could not create the quote. Please try again.').slice(0, 250);
      return m.reply(`_${message}_`);
    }
  },
};

module.exports.messageText = messageText;
module.exports.originalReply = originalReply;
module.exports.resolveDisplayName = resolveDisplayName;
