'use strict';
/**
 * Short-lived vault of complete view-once messages, keyed by message ID alone.
 *
 * Why: the message store is keyed by "<chat jid>:<id>", and WhatsApp can show
 * the same chat under different JID forms (phone vs LID), so a lookup built
 * from the reply's chat can miss the stored original. Looking up by the
 * message ID only (and always keeping the most complete copy) is what makes
 * `.vv` find the original reliably.
 */

const { unwrap, mediaPayloadScore, VIEW_ONCE_KEYS, MEDIA_TYPES } = require('./viewOnce');

const MAX_ENTRIES = 500;
const TTL_MS = 60 * 60 * 1000;
const vault = new Map();                       // id -> { envelope, score, at }
const stats = { placeholders: 0, copies: 0, answers: 0 };

/** Cheap check for "this message the member sent is a view-once" (quotes ignored). */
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

/** Keep the most complete copy of every view-once that passes through. */
function remember(msg) {
  try {
    const id = msg?.key?.id;
    if (!id || !msg.message || !quickViewOnce(msg.message)) return false;
    const score = mediaPayloadScore(unwrap(msg.message) || msg.message);
    const had = vault.get(id);
    if (had && had.score > score) return false;
    if (!had) stats.copies++;
    else if (score > had.score) stats.answers++;      // a later, richer copy (the phone's resend)
    vault.delete(id);                                  // re-insert = newest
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
