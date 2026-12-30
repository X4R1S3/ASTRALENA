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

const { unwrap, mediaPayloadScore, VIEW_ONCE_KEYS, MEDIA_TYPES } = require('./viewOnce');

const MAX_ENTRIES = 500;
const TTL_MS = 60 * 60 * 1000;
const vault = new Map();
const stats = { placeholders: 0, copies: 0, answers: 0 };

function quickViewOnce(message) {
  const m = unwrap(message) || message;
  if (!m || typeof m !== 'object') return false;
  if (VIEW_ONCE_KEYS.some(k => m[k])) return true;
  const raw = message;
  if (raw && VIEW_ONCE_KEYS.some(k => raw[k])) return true;
  for (const [key] of MEDIA_TYPES) if (m[key]?.viewOnce === true) return true;
  return m.extendedTextMessage?.viewOnce === true;
}

function prune(now = Date.now()) {
  for (const [id, e] of vault) if (now - e.at > TTL_MS) vault.delete(id);
  while (vault.size > MAX_ENTRIES) vault.delete(vault.keys().next().value);
}

function remember(msg) {
  try {
    const id = msg?.key?.id;
    if (!id || !msg.message || !quickViewOnce(msg.message)) return false;
    const score = mediaPayloadScore(unwrap(msg.message) || msg.message);
    const had = vault.get(id);
    if (had && had.score > score) return false;
    if (!had) stats.copies++;
    else if (score > had.score) stats.answers++;
    vault.delete(id);
    vault.set(id, { envelope: msg, score, at: Date.now() });
    prune();
    return true;
  } catch { return false; }
}

const find = id => {
  const e = id ? vault.get(id) : null;
  if (!e) return null;
  if (Date.now() - e.at > TTL_MS) { vault.delete(id); return null; }
  return e.envelope;
};

module.exports = { remember, find, quickViewOnce, stats, _reset() { vault.clear(); stats.placeholders = stats.copies = stats.answers = 0; } };
