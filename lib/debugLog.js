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

const enabled = () => process.env.ASTRALENA_DEBUG_LINK !== '0';

const time = () => new Date().toLocaleTimeString('en-GB', { hour12: false });

function maskJid(jid) {
  const s = String(jid ?? '');
  return s.replace(/\d{6,}/g, d => `${d.slice(0, 3)}${'*'.repeat(Math.max(d.length - 5, 1))}${d.slice(-2)}`);
}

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
      console.log(line);
    } catch {   }
  };
  return fn;
}

module.exports = { make, maskJid, safe, describeError, enabled };
