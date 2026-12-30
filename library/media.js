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

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');

const execFileAsync = promisify(execFile);

function resolveFfmpegPath() {
  try {
    return require('@ffmpeg-installer/ffmpeg').path;
  } catch {}
  try {
    return require('ffmpeg-static');
  } catch {}
  return 'ffmpeg';
}

const ffmpegBinary = resolveFfmpegPath();

function quotedMessage(message) {
  return message?.quoted || message;
}

function mimeOf(message) {
  return message?.mimetype || message?.msg?.mimetype || '';
}

async function download(message) {
  if (typeof message?.download !== 'function') throw new Error('Reply to media');
  return message.download();
}

function tempDir() {
  const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');
  const directory = path.join(PROJECT_ROOT, 'temp');
  fs.mkdirSync(directory, { recursive: true });
  return directory;
}

async function normalizeInput(buffer, mime) {
  if (!/webp/.test(mime || '')) return { buffer, ext: null };
  try {
    const sharp = require('sharp');
    const img = sharp(buffer, { animated: true });
    const meta = await img.metadata();
    if (meta.pages && meta.pages > 1) {
      const gifBuffer = await img.gif().toBuffer();
      return { buffer: gifBuffer, ext: 'gif' };
    }
  } catch {
  }
  return { buffer, ext: null };
}

async function ffmpeg(input, output, args) {
  try {
    await execFileAsync(ffmpegBinary, ['-y', '-i', input, ...args, output]);
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw new Error('ffmpeg binary not found — run "npm install" so @ffmpeg-installer/ffmpeg is available.');
    }
    throw err;
  }
}

function cleanup(...files) {
  for (const file of files) {
    try { fs.rmSync(file, { recursive: true, force: true }); } catch {}
  }
}

module.exports = { fs, path, quotedMessage, mimeOf, download, tempDir, ffmpeg, cleanup, normalizeInput };
