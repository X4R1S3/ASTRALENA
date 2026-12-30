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


const ROOT = path.join(PROJECT_ROOT, 'database');
const MESSAGE_DB = path.join(ROOT, 'message-store.json');
const MEDIA_DB = path.join(ROOT, 'media-store.json');
const MAX_ENTRIES = 200;
const DEBOUNCE_MS = 1500;
const MAX_DELAY_MS = 8000;

function _makeStore(file) {
  const state = {
    mem: null,
    loaded: false,
    flushTimer: null,
    firstPendingWriteAt: 0,
  };

  function loadOnce() {
    if (state.loaded) return;
    state.loaded = true;
    try {
      state.mem = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      state.mem = {};
    }
  }

  function flush() {
    if (state.flushTimer) {
      clearTimeout(state.flushTimer);
      state.flushTimer = null;
    }
    state.firstPendingWriteAt = 0;
    if (!state.mem) return;
    const keys = Object.keys(state.mem);
    const trimmed =
      keys.length > MAX_ENTRIES
        ? Object.fromEntries(keys.slice(-MAX_ENTRIES).map((k) => [k, state.mem[k]]))
        : state.mem;
    const json = JSON.stringify(trimmed);
    fs.mkdir(ROOT, { recursive: true }, () => {
      fs.writeFile(file, json, (err) => {
        if (err) console.error(`[messageStore] async write failed (${path.basename(file)}):`, err.message);
      });
    });
  }

  function scheduleFlush() {
    const now = Date.now();
    if (!state.firstPendingWriteAt) state.firstPendingWriteAt = now;
    if (state.flushTimer) clearTimeout(state.flushTimer);
    if (now - state.firstPendingWriteAt >= MAX_DELAY_MS) {
      flush();
      return;
    }
    state.flushTimer = setTimeout(flush, DEBOUNCE_MS);
    state.flushTimer.unref?.();
  }

  function get(key) {
    loadOnce();
    return state.mem[key];
  }

  function set(key, value) {
    loadOnce();
    state.mem[key] = value;
    scheduleFlush();
  }

  function findByIdSuffix(id) {
    loadOnce();
    const tail = `:${id}`;
    const out = [];
    for (const k of Object.keys(state.mem)) if (k.endsWith(tail)) out.push(state.mem[k]);
    return out;
  }

  return { get, set, findByIdSuffix };
}

const _messages = _makeStore(MESSAGE_DB);
const _media = _makeStore(MEDIA_DB);

function keyOf(messageKey) {
  return `${messageKey?.remoteJid || ''}:${messageKey?.id || ''}`;
}
function saveMessage(message) {
  const key = keyOf(message?.key);
  if (!key || key === ':') return;
  _messages.set(key, message);
}
function getMessage(messageKey) {
  return _messages.get(keyOf(messageKey)) || null;
}
function findById(id) {
  return id ? _messages.findByIdSuffix(String(id)) : [];
}
function saveMedia(messageKey, media) {
  const key = keyOf(messageKey);
  if (!key || key === ':') return;
  _media.set(key, media);
}
function getMedia(messageKey) {
  return _media.get(keyOf(messageKey)) || null;
}
module.exports = { keyOf, saveMessage, getMessage, findById, saveMedia, getMedia };
            
