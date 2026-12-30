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

const crypto = require('crypto');

function hashPin(pin) {
  return crypto.createHash('sha256').update(String(pin)).digest('hex');
}

function normalizePin(pin) {
  return /^\d{4,8}$/.test(String(pin || '')) ? String(pin) : null;
}

function setPin(user, pin) {
  const normalized = normalizePin(pin);
  if (!normalized) return false;
  user.pinHash = hashPin(normalized);
  return true;
}

function verifyPin(user, pin) {
  const normalized = normalizePin(pin);
  return Boolean(user.pinHash && normalized && hashPin(normalized) === user.pinHash);
}

function requirePin(user, pin) {
  if (!user.pinHash) return { ok: false, message: 'Set your economy PIN first with *.setpin <4-8 digits>*.' };
  if (!verifyPin(user, pin)) return { ok: false, message: 'Invalid PIN. Usage: *.command <amount> <PIN>*.' };
  return { ok: true };
}

module.exports = { hashPin, normalizePin, setPin, verifyPin, requirePin };
