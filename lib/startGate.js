'use strict';
/**
 * `npm start` entry. Same pm2 look as before for a bot that is already
 * logged in, but a FIRST login (nothing to restore, nothing in settings) runs
 * without pm2 so the panel console can actually reach the login questions.
 * After the bot is linked, every later start goes through pm2 again.
 */
const path = require('path');
const { spawn } = require('child_process');
const boot = require('./pm2Boot');
const { loginPending } = require('./loginPrompt');

const entry = path.join(__dirname, '..', 'index.js');

if (process.env.ASTRALENA_NO_PM2 !== '1' && !loginPending()) {
  boot.relaunch(entry);
} else {
  const child = spawn(process.execPath, [entry], { stdio: 'inherit', env: { ...process.env, ASTRALENA_NO_PM2: '1' } });
  child.on('exit', (code) => process.exit(code ?? 0));
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { try { child.kill(sig); } catch { /* gone */ } });
}
