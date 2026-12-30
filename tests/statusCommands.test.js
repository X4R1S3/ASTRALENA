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

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const projectRoot = path.join(__dirname, '..');
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'astralena-status-command-'));
const originalCwd = process.cwd();
const originalProjectRoot = process.env.ASTRALENA_PROJECT_ROOT;
const replies = [];
const m = {
  chat: '1234567890@s.whatsapp.net',
  reply: async (text) => { replies.push(String(text)); return text; },
};

async function run() {
  process.chdir(tempRoot);
  process.env.ASTRALENA_PROJECT_ROOT = tempRoot;
  fs.mkdirSync(path.join(tempRoot, 'database'), { recursive: true });

  const autoVV = require(path.join(projectRoot, 'commands/owner/autovv.js'));
  await autoVV.execute({ prefix: '.' }, m, ['on']);
  assert.match(replies.pop(), /AutoVV updated — ON for this chat/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(tempRoot, 'database/autovv.json'), 'utf8'))[m.chat], true);

  const autoLike = require(path.join(projectRoot, 'commands/owner/autoreactstatus.js'));
  for (const alias of ['autolike', 'statuslike', 'likestatus']) assert(autoLike.aliases.includes(alias));
  const bot = { prefix: '.', config: {} };
  await autoLike.execute(bot, m, []);
  assert.match(replies.pop(), /Auto status like: OFF/);
  await autoLike.execute(bot, m, ['on']);
  assert.match(replies.pop(), /Auto status like: ON/);
  assert.equal(JSON.parse(fs.readFileSync(path.join(tempRoot, 'config.json'), 'utf8')).statusReact.enabled, true);
  await autoLike.execute(bot, m, ['status']);
  assert.match(replies.pop(), /Auto status like: ON/);

  fs.writeFileSync(path.join(tempRoot, 'database/autoreply.json'), JSON.stringify({
    enabled: true,
    triggers: ['hello'],
    message: 'Hi there',
  }));
  const autoReply = require(path.join(projectRoot, 'commands/bot/autoreply.js'));
  await autoReply.execute({ prefix: '.', config: { AUTOREPLY: 'hello', AUTOREPLY_MSG: 'Hi there' } }, m, ['status']);
  const status = replies.pop();
  assert.match(status, /Auto-reply status: ON/);
  assert.match(status, /hello/);
  assert.match(status, /Hi there/);

  console.log('statusCommands: AutoVV, auto-like, and autoreply checks passed');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => {
  process.chdir(originalCwd);
  if (originalProjectRoot === undefined) delete process.env.ASTRALENA_PROJECT_ROOT;
  else process.env.ASTRALENA_PROJECT_ROOT = originalProjectRoot;
  fs.rmSync(tempRoot, { recursive: true, force: true });
});
