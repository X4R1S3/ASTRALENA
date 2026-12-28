'use strict';

const { CAPTION } = require('../../lib/captionEngine');
const store = require('../../lib/messageStore');
const renderer = require('../../lib/quoteRenderer');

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

function displayName(name, jid) {
  const candidate = String(name || '').trim();
  if (candidate) return candidate.slice(0, 128);
  const id = String(jid || '').split('@')[0].split(':')[0];
  return (id || 'User').slice(0, 128);
}

async function originalReply(m, directStored) {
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
    name: displayName(nestedStored?.pushName, sender),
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
      const replyMessage = includeReply ? await originalReply(m, directStored) : undefined;
      const sender = m.contextInfo?.participant || m.contextInfo?.participantAlt || m.quoted.key?.participant || (!m.isGroup ? m.chat : null);
      const name = displayName(directStored?.pushName, sender);
      let avatar;
      if (sender && typeof sock?.profilePictureUrl === 'function') {
        avatar = await sock.profilePictureUrl(sender, 'image').catch(() => undefined);
      }
      const backgroundColor = renderer.COLORS[Math.floor(Math.random() * renderer.COLORS.length)];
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
