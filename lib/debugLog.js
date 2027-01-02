'use strict';
/**
 * Panel debug lines for the WhatsApp link (CONN), the view-once family (VV),
 * and auto status view/react (STATUS).
 *
 *   [DEBUG-CONN]   12:01:05 connection.update connection=close statusCode=401 ...
 *   [DEBUG-VV]     12:03:44 .vv quoted keys=viewOnceMessageV2 ...
 *   [DEBUG-STATUS] 12:04:10 react skipped: statusReact.enabled is false in config.json
 *
 * Screenshot those lines from the panel console and send them over.
 * Nothing secret is printed: no keys, no tokens, phone numbers are masked.
 * Turn it off with ASTRALENA_DEBUG_LINK=0.
 */

const enabled = () => process.env.ASTRALENA_DEBUG_LINK === '1';

const time = () => new Date().toLocaleTimeString('en-GB', { hour12: false });

/** 2349012345678@s.whatsapp.net -> 234*******78@s.whatsapp.net */
function maskJid(jid) {
  const s = String(jid ?? '');
  return s.replace(/\d{6,}/g, d => `${d.slice(0, 3)}${'*'.repeat(Math.max(d.length - 5, 1))}${d.slice(-2)}`);
}

/** JSON that survives Buffers / circular refs and stays short. */
function safe(value, max = 300) {
  try {
    const seen = new WeakSet();
    const out = JSON.stringify(value, (k, v) => {
      if (Buffer.isBuffer(v)) return `<Buffer ${v.length}>`;
      if (v && v.type === 'Buffer' && Array.isArray(v.data)) return `<Buffer ${v.data.length}>`;
      if (v instanceof Uint8Array) return `<Bytes ${v.length}>`;
      if (typeof v === 'bigint') return String(v);
      if (v && typeof v === 'object') { if (seen.has(v)) return '<circular>'; seen.add(v); }
      return v;
    });
    if (out === undefined) return String(value);
    return out.length > max ? `${out.slice(0, max)}…(+${out.length - max})` : out;
  } catch { return '<unprintable>'; }
}

/** Short description of an Error (message, status code, boom data). */
function describeError(err) {
  if (!err) return 'none';
  const parts = [];
  parts.push(`msg=${JSON.stringify(String(err.message || err).slice(0, 160))}`);
  const code = err.output?.statusCode ?? err.statusCode ?? err.code;
  if (code !== undefined) parts.push(`code=${code}`);
  if (err.output?.payload?.error) parts.push(`payload=${JSON.stringify(err.output.payload.error)}`);
  if (err.data !== undefined && err.data !== null) parts.push(`data=${safe(err.data, 200)}`);
  return parts.join(' ');
}

function make(tag) {
  const fn = (message, fields) => {
    if (!enabled()) return;
    try {
      let line = `[DEBUG-${tag}] ${time()} ${message}`;
      if (fields && typeof fields === 'object') {
        line += ' ' + Object.entries(fields).map(([k, v]) => `${k}=${typeof v === 'string' ? v : safe(v, 160)}`).join(' ');
      } else if (fields !== undefined) {
        line += ' ' + String(fields);
      }
      console.log(line);   // a single string, so the panel console filter can match it
    } catch { /* debug must never break the bot */ }
  };
  return fn;
}

module.exports = { make, maskJid, safe, describeError, enabled };
