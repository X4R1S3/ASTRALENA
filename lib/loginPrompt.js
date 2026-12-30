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

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');
const LOGIN_FILE = path.join(ROOT, 'login.txt');
const POLL_MS = 1500;

const digits = (v) => String(v || '').replace(/[^0-9]/g, '');
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch { return {}; } };

function presetPhone(config = {}, env = process.env) {
  const n = digits(env.PHONE_NUMBER || config.phoneNumber);
  return n.length >= 7 ? n : '';
}

function loginPending(env = process.env, root = ROOT) {
  const cfg = readJson(path.join(root, 'config.json'));
  if (readJson(path.join(root, 'session', 'creds.json'))?.me?.id) return false;
  if (String(env.SESSION_ID || cfg.sessionId || '').trim()) return false;
  if (presetPhone(cfg, env)) return false;
  try { if (fs.readFileSync(path.join(root, 'session', '.sessionId'), 'utf8').trim()) return false; } catch {   }
  return true;
}

function takeLoginFile(file = LOGIN_FILE) {
  try {
    const text = fs.readFileSync(file, 'utf8').split(/\r?\n/).map((l) => l.trim()).find(Boolean);
    if (!text) return '';
    try { fs.unlinkSync(file); } catch {   }
    return text;
  } catch { return ''; }
}

function ask(question, { input = process.stdin, output = process.stdout, file = LOGIN_FILE, pollMs = POLL_MS, hint = true } = {}) {
  return new Promise((resolve) => {
    let done = false;
    let timer = null;
    let rl = null;
    const finish = (answer) => {
      if (done) return;
      done = true;
      clearInterval(timer);
      try { rl?.close(); } catch {   }
      resolve(String(answer ?? '').trim());
    };

    try {
      rl = readline.createInterface({ input, output });
      rl.question(question, finish);
      rl.on('close', () => {
        if (done) return;
        output.write('\nThis panel is not passing console typing to the bot.\n' +
          'Open login.txt in the file manager, type your answer there and save it.\n');
      });
    } catch {   }

    if (hint) output.write(`(No keyboard? Type your answer in login.txt and save it)\n`);
    timer = setInterval(() => { const text = takeLoginFile(file); if (text) finish(text); }, pollMs);
  });
}

module.exports = { LOGIN_FILE, presetPhone, loginPending, takeLoginFile, ask, digits };
