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

const FONT = process.env.ASTRALENA_QUOTE_FONT || '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';
const MAX_TEXT = 4096;
const MAX_LINES = 120;
const MAX_HEIGHT = 16000;
const COLORS = Object.freeze(['#FFFFFF']);
const PHOTO_HOSTS = ['whatsapp.net', 'whatsapp.com', 'fbcdn.net'];

function escapeMarkup(text) {
  return String(text)
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function validateQuote({ text, replyMessage, backgroundColor }) {
  if (typeof text !== 'string' || !text.trim() || text.length > MAX_TEXT) {
    throw new Error('Quote text must contain 1–4096 characters.');
  }
  if (replyMessage && (typeof replyMessage.text !== 'string' || !replyMessage.text.trim() || replyMessage.text.length > MAX_TEXT)) {
    throw new Error('Original reply text must contain 1–4096 characters.');
  }
  if (!/^#[0-9a-f]{6}$/i.test(backgroundColor)) throw new Error('Invalid quote background color.');
  const lineCount = [text, replyMessage?.text].filter(Boolean).join('\n').split(/\r?\n/).length;
  if (lineCount > MAX_LINES) throw new Error('This quote has too many line breaks for one readable image.');
}

async function rasterText(sharp, text, size, color, width, bold = false) {
  const markup = `<span foreground="${color}"${bold ? ' weight="bold"' : ''}>${escapeMarkup(text)}</span>`;
  return sharp({
    text: {
      text: markup,
      font: `DejaVu Sans ${size}`,
      fontfile: FONT,
      width,
      dpi: 72,
      rgba: true,
      wrap: 'word-char',
      spacing: 8,
    },
  }).png().toBuffer({ resolveWithObject: true });
}

function allowedPhotoUrl(raw) {
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();
    const allowed = PHOTO_HOSTS.some(domain => host === domain || host.endsWith(`.${domain}`));
    if (url.protocol !== 'https:' || !allowed || url.username || url.password || url.port) return null;
    return url;
  } catch {
    return null;
  }
}

async function avatarLayer(rawUrl, sharp) {
  let url = allowedPhotoUrl(rawUrl);
  if (!url) return undefined;
  try {
    let response;
    for (let redirects = 0; redirects <= 2; redirects++) {
      response = await fetch(url, {
        headers: { accept: 'image/*' },
        redirect: 'manual',
        signal: AbortSignal.timeout(4000),
      });
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get('location');
      if (!location || redirects === 2) return undefined;
      url = allowedPhotoUrl(new URL(location, url).toString());
      if (!url) return undefined;
    }
    if (!response?.ok || !response.body?.getReader) return undefined;
    const declared = Number(response.headers.get('content-length') || 0);
    if (declared > 2 * 1024 * 1024) return undefined;
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(Buffer.from(value));
      total += value.byteLength;
      if (total > 2 * 1024 * 1024) {
        await reader.cancel().catch(() => {});
        return undefined;
      }
    }
    const bytes = Buffer.concat(chunks, total);
    if (!bytes.length) return undefined;
    const mask = Buffer.from('<svg width="96" height="96"><circle cx="48" cy="48" r="48" fill="white"/></svg>');
    return await sharp(bytes, { limitInputPixels: 2048 * 2048 })
      .rotate().resize(96, 96, { fit: 'cover' })
      .composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  } catch {
    return undefined;
  }
}

async function renderQuote({ text, name, avatar, replyMessage, backgroundColor = '#FFFFFF' }, compact = false) {
  validateQuote({ text, replyMessage, backgroundColor });
  const sharp = require('sharp');
  const rgb = [1, 3, 5].map(offset => parseInt(backgroundColor.slice(offset, offset + 2), 16));
  const light = rgb[0] * 0.299 + rgb[1] * 0.587 + rgb[2] * 0.114 > 160;
  const foreground = light ? '#000000' : '#F5F7F8';
  const accent = light ? '#087F78' : '#66DFCE';
  const outside = light ? '#EDF1F3' : '#101719';
  const replyFill = light ? '#E4F1EF' : '#263D3B';

  const width = compact ? 512 : 1200;
  const cardX = compact ? 64 : 152;
  const edge = compact ? 12 : 32;
  const inset = compact ? 20 : 40;
  const cardWidth = width - cardX - edge;
  const contentX = cardX + inset;
  const contentWidth = cardWidth - inset * 2;
  const replyInset = compact ? 20 : 28;
  const replyPadding = compact ? 16 : 26;
  const avatarSize = compact ? 48 : 96;
  const avatarLeft = compact ? 8 : 32;
  const avatarTop = compact ? 28 : 52;
  const avatarX = avatarLeft + avatarSize / 2;
  const avatarY = avatarTop + avatarSize / 2;
  const layers = [];
  const shapes = [];
  let y = compact ? 40 : 76;

  async function place(value, size, color, maxWidth, left, bold = false) {
    const layer = await rasterText(sharp, value, size, color, maxWidth, bold);
    if (layer.info.height > MAX_HEIGHT) throw new Error('This quote is too tall for one readable image.');
    layers.push({ input: layer.data, left, top: y });
    y += layer.info.height;
  }

  await place(String(name || 'User').slice(0, 128), compact ? 30 : 34, accent, contentWidth, contentX, true);
  y += compact ? 16 : 26;

  if (replyMessage) {
    const top = y;
    y += replyPadding;
    await place(String(replyMessage.name || 'User').slice(0, 128), compact ? 26 : 30, accent, contentWidth - replyInset * 2, contentX + replyInset, true);
    y += compact ? 12 : 16;
    await place(replyMessage.text, compact ? 38 : 34, foreground, contentWidth - replyInset * 2, contentX + replyInset);
    y += replyPadding;
    shapes.push(`<rect x="${contentX}" y="${top}" width="${contentWidth}" height="${y - top}" rx="${compact ? 12 : 16}" fill="${replyFill}"/><rect x="${contentX}" y="${top + 10}" width="${compact ? 4 : 6}" height="${y - top - 20}" rx="3" fill="${accent}"/>`);
    y += compact ? 18 : 30;
  }

  await place(text, compact ? 48 : 40, foreground, contentWidth, contentX);
  const height = Math.max(compact ? 160 : 240, y + (compact ? 40 : 76));
  if (height > MAX_HEIGHT) throw new Error('This quote is too tall for one readable image. Use the image option for long quotes.');

  const frame = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">` +
    `${compact ? '' : `<rect width="${width}" height="${height}" fill="${outside}"/>`}` +
    `<rect x="${cardX}" y="${edge}" width="${cardWidth}" height="${height - edge * 2}" rx="${compact ? 20 : 28}" fill="${backgroundColor}"/>` +
    `${shapes.join('')}<circle cx="${avatarX}" cy="${avatarY}" r="${avatarSize / 2}" fill="${accent}"/></svg>`
  );

  const photo = await avatarLayer(avatar, sharp);
  if (photo) {
    const cropped = compact ? await sharp(photo).resize(avatarSize, avatarSize).png().toBuffer() : photo;
    layers.push({ input: cropped, left: avatarLeft, top: avatarTop });
  } else {
    const initial = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(String(name || 'User'))][0]?.segment || 'U';
    const layer = await rasterText(sharp, initial, compact ? 24 : 38, outside, compact ? 44 : 80, true);
    layers.push({
      input: layer.data,
      left: Math.max(avatarLeft, avatarX - Math.floor(layer.info.width / 2)),
      top: Math.max(avatarTop, avatarY - Math.floor(layer.info.height / 2)),
    });
  }

  const rendered = sharp(frame).composite(layers);
  if (!compact) return rendered.jpeg({ quality: 94, chromaSubsampling: '4:4:4' }).toBuffer();
  return rendered.png().toBuffer()
    .then(buffer => sharp(buffer).trim().resize(512, 512, {
      fit: 'contain',
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    }).webp({ quality: 92, alphaQuality: 100, effort: 4 }).toBuffer());
}

function chooseColor() {
  return COLORS[Math.floor(Math.random() * COLORS.length)];
}

function needsLocalSticker(text) {
  const lines = String(text || '').split(/\r?\n/).reduce((sum, line) => sum + Math.max(1, Math.ceil(Array.from(line).length / 32)), 0);
  return String(text || '').length > 160 || lines > 4;
}

async function quoteImage(options) {
  return renderQuote({ ...options, backgroundColor: options.backgroundColor || chooseColor() }, false);
}

async function quoteSticker(options) {
  const textLength = String(options.text || '').length + String(options.replyMessage?.text || '').length;
  const lines = [options.text, options.replyMessage?.text].filter(Boolean).join('\n').split(/\r?\n/).length;
  if (textLength > 1600 || lines > 40) throw new Error('This quote is too long for a sticker. Use the image option instead.');
  return renderQuote({ ...options, backgroundColor: options.backgroundColor || chooseColor() }, true);
}

module.exports = {
  COLORS,
  escapeMarkup,
  validateQuote,
  allowedPhotoUrl,
  needsLocalSticker,
  quoteImage,
  quoteSticker,
};
