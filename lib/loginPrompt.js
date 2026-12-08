'use strict';
/**
 * First-time login input (session id / phone number) that works on panels.
 *
 * Why this exists: on a hosting panel the bot is normally started through pm2,
 * and pm2 does NOT pass the panel console's keyboard to the bot. The old
 * readline prompt therefore waited forever and every answer typed in the
 * console was ignored. This module gives the prompt three ways to be answered:
 *
 *   1. Settings   PHONE_NUMBER / SESSION_ID panel variables (or config.json
 *                 "phoneNumber" / "sessionId") skip the question entirely.
 *   2. Console    still works whenever the console really reaches the bot
 *                 (the start script now keeps pm2 out of the first login).
 *   3. login.txt  a file in the project folder. Put the answer in it and save;
 *                 the bot reads it within a couple of seconds, then deletes it.
 *                 In the method question it also accepts a full answer, e.g.
 *                 "phone 2349012345678" or "session astralena_ai-xxxx".
 */

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');
const LOGIN_FILE = path.join(ROOT, 'login.txt');
const POLL_MS = 1500;

const digits = (v) => String(v || '').replace(/[^0-9]/g, '');
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')) || {}; } catch { return {}; } };

/** Phone number given through settings (7+ digits), or ''. */
function presetPhone(config = {}, env = process.env) {
  const n = digits(env.PHONE_NUMBER || config.phoneNumber);
  return n.length >= 7 ? n : '';
}

/**
 * True when the bot has nothing to log in with yet, so the first start has to
 * ask a human. Used by the start script to keep pm2 (no keyboard) out of it.
 */
function loginPending(env = process.env, root = ROOT) {
  const cfg = readJson(path.join(root, 'config.json'));
  if (readJson(path.join(root, 'session', 'creds.json'))?.me?.id) return false;
  if (String(env.SESSION_ID || cfg.sessionId || '').trim()) return false;
  if (presetPhone(cfg, env)) return false;
  try { if (fs.readFileSync(path.join(root, 'session', '.sessionId'), 'utf8').trim()) return false; } catch { /* none */ }
  return true;
}

function takeLoginFile(file = LOGIN_FILE) {
  try {
    const text = fs.readFileSync(file, 'utf8').split(/\r?\n/).map((l) => l.trim()).find(Boolean);
    if (!text) return '';
    try { fs.unlinkSync(file); } catch { /* read-only panel folder: harmless, answer already read */ }
    return text;
  } catch { return ''; }
}

/**
 * Ask one question. Resolves with the first answer from the console or from
 * login.txt. `input` / `output` / `file` are injectable for tests.
 */
function ask(question, { input = process.stdin, output = process.stdout, file = LOGIN_FILE, pollMs = POLL_MS, hint = true } = {}) {
  return new Promise((resolve) => {
    let done = false;
    let timer = null;
    let rl = null;
    const finish = (answer) => {
      if (done) return;
      done = true;
      clearInterval(timer);
      try { rl?.close(); } catch { /* already closed */ }
      resolve(String(answer ?? '').trim());
    };

    try {
      rl = readline.createInterface({ input, output });
      rl.question(question, finish);
      rl.on('close', () => {
        if (done) return;
        // The console is not connected to the bot (typical under pm2): say so
        // once and keep waiting for login.txt instead of hanging silently.
        output.write('\nThis panel is not passing console typing to the bot.\n' +
          'Open login.txt in the file manager, type your answer there and save it.\n');
      });
    } catch { /* no usable console: login.txt below still works */ }

    if (hint) output.write(`(No keyboard? Type your answer in login.txt and save it)\n`);
    timer = setInterval(() => { const text = takeLoginFile(file); if (text) finish(text); }, pollMs);
  });
}

module.exports = { LOGIN_FILE, presetPhone, loginPending, takeLoginFile, ask, digits };
