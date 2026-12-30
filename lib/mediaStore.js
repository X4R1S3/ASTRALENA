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
const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');


const DIR = path.join(PROJECT_ROOT, 'database', 'media-store');
const INDEX_FILE = path.join(PROJECT_ROOT, 'database', 'media-store-index.json');

const MAX_FILES = 50;
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

let _indexMem = null;
let _indexLoaded = false;
let _indexFlushTimer = null;
const INDEX_DEBOUNCE_MS = 1000;

function ensureDir() {
  fs.mkdirSync(DIR, { recursive: true });
}

function _loadIndexOnce() {
  if (_indexLoaded) return;
  _indexLoaded = true;
  try {
    _indexMem = JSON.parse(fs.readFileSync(INDEX_FILE, 'utf8'));
  } catch {
    _indexMem = {};
  }
}

function readIndex() {
  _loadIndexOnce();
  return _indexMem;
}

function scheduleIndexFlush() {
  if (_indexFlushTimer) clearTimeout(_indexFlushTimer);
  _indexFlushTimer = setTimeout(() => {
    _indexFlushTimer = null;
    if (!_indexMem) return;
    ensureDir();
    const json = JSON.stringify(_indexMem);
    fs.writeFile(INDEX_FILE, json, (err) => {
      if (err) console.error('[MEDIA-STORE] async index write failed:', err.message);
    });
  }, INDEX_DEBOUNCE_MS);
  _indexFlushTimer.unref?.();
}

function writeIndex(idx) {
  _indexMem = idx;
  _indexLoaded = true;
  scheduleIndexFlush();
}

function keyOf(msgKey) {
  return `${msgKey?.remoteJid || ''}:${msgKey?.id || ''}`;
}

function safeFileName(key, mimetype) {
  const clean = key.replace(/[^a-zA-Z0-9:_-]/g, '_');
  const part = (mimetype || '').split(';')[0].split('/')[1];
  const ext = (part || 'bin').replace(/[^a-z0-9]/gi, '') || 'bin';
  return `${clean}.${ext}`;
}

function prune(idx) {
  const now = Date.now();
  const keys = Object.keys(idx);

  const stale = keys.filter((k) => now - (idx[k].ts || 0) > MAX_AGE_MS);
  for (const k of stale) {
    const file = idx[k].file;
    delete idx[k];
    if (file) fs.unlink(path.join(DIR, file), () => {});
  }

  const remaining = Object.keys(idx);
  if (remaining.length <= MAX_FILES) return;
  const sorted = remaining.sort((a, b) => (idx[a].ts || 0) - (idx[b].ts || 0));
  const toRemove = sorted.slice(0, remaining.length - MAX_FILES);
  for (const k of toRemove) {
    const file = idx[k].file;
    delete idx[k];
    if (file) {
      fs.unlink(path.join(DIR, file), () => {});
    }
  }
}

function save(msgKey, buffer, meta = {}) {
  const key = keyOf(msgKey);
  if (!key || key === ':' || !buffer || !buffer.length) return null;
  ensureDir();
  const file = safeFileName(key, meta.mimetype);
  const filePath = path.join(DIR, file);

  fs.writeFile(filePath, buffer, (err) => {
    if (err) {
      console.error('[MEDIA-STORE] write error:', err.message);
      return;
    }
    const idx = readIndex();
    idx[key] = { file, type: meta.type, mimetype: meta.mimetype, fileName: meta.fileName, ptt: !!meta.ptt, ts: Date.now() };
    prune(idx);
    scheduleIndexFlush();
  });

  return filePath;
}

function get(msgKey) {
  const key = keyOf(msgKey);
  if (!key || key === ':') return null;
  const idx = readIndex();
  const entry = idx[key];
  if (!entry) return null;
  try {
    const buffer = fs.readFileSync(path.join(DIR, entry.file));
    return { buffer, type: entry.type, mimetype: entry.mimetype, fileName: entry.fileName, ptt: entry.ptt };
  } catch {
    return null;
  }
}

function remove(msgKey) {
  const key = keyOf(msgKey);
  if (!key || key === ':') return;
  const idx = readIndex();
  const entry = idx[key];
  if (!entry) return;
  delete idx[key];
  scheduleIndexFlush();
  if (entry.file) {
    fs.unlink(path.join(DIR, entry.file), () => {});
  }
}

module.exports = { save, get, remove, keyOf };
