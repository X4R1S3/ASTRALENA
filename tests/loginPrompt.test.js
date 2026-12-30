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
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { PassThrough } = require('stream');
const lp = require('../lib/loginPrompt');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'astralena-login-'));
const out = () => { const s = new PassThrough(); let t = ''; s.on('data', (d) => { t += d; }); s.text = () => t; return s; };
let passed = 0;
const check = async (label, fn) => { try { await fn(); passed++; console.log(`  ok - ${label}`); } catch (e) { console.error(`  FAIL - ${label}\n    ${e.stack}`); process.exitCode = 1; } };

(async () => {
  await check('presetPhone reads PHONE_NUMBER / config.phoneNumber, ignores short values', () => {
    assert.strictEqual(lp.presetPhone({}, { PHONE_NUMBER: '+234 901 234 5678' }), '2349012345678');
    assert.strictEqual(lp.presetPhone({ phoneNumber: '2349012345678' }, {}), '2349012345678');
    assert.strictEqual(lp.presetPhone({ phoneNumber: '12' }, {}), '');
    assert.strictEqual(lp.presetPhone({}, {}), '');
  });

  await check('loginPending: true with nothing, false with creds / session id / phone / saved id', () => {
    const root = fs.mkdtempSync(path.join(tmp, 'r-'));
    fs.writeFileSync(path.join(root, 'config.json'), '{}');
    assert.strictEqual(lp.loginPending({}, root), true);
    assert.strictEqual(lp.loginPending({ SESSION_ID: 'astralena_ai-x' }, root), false);
    assert.strictEqual(lp.loginPending({ PHONE_NUMBER: '2349012345678' }, root), false);
    fs.mkdirSync(path.join(root, 'session'));
    fs.writeFileSync(path.join(root, 'session', 'creds.json'), JSON.stringify({ registered: false }));
    assert.strictEqual(lp.loginPending({}, root), true, 'half-finished pairing still needs a human');
    fs.writeFileSync(path.join(root, 'session', 'creds.json'), JSON.stringify({ me: { id: '1:2@s.whatsapp.net' } }));
    assert.strictEqual(lp.loginPending({}, root), false);
  });

  await check('console answer is returned', async () => {
    const input = new PassThrough();
    const p = lp.ask('Choose: ', { input, output: out(), file: path.join(tmp, 'none.txt'), pollMs: 50 });
    input.write('2\n');
    assert.strictEqual(await p, '2');
  });

  await check('dead console (EOF, like pm2) → explains, then login.txt answers', async () => {
    const input = new PassThrough();
    const output = out();
    const file = path.join(tmp, 'login.txt');
    const p = lp.ask('Choose: ', { input, output, file, pollMs: 30 });
    input.end();
    await new Promise((r) => setTimeout(r, 120));
    assert.match(output.text(), /not passing console typing/);
    fs.writeFileSync(file, '\n  phone 2349012345678 \n');
    assert.strictEqual(await p, 'phone 2349012345678');
    assert.strictEqual(fs.existsSync(file), false, 'file is consumed');
  });

  await check('login.txt written BEFORE the prompt is picked up too', async () => {
    const file = path.join(tmp, 'early.txt');
    fs.writeFileSync(file, '2');
    assert.strictEqual(await lp.ask('Choose: ', { input: new PassThrough(), output: out(), file, pollMs: 30 }), '2');
  });

  fs.rmSync(tmp, { recursive: true, force: true });
  console.log(`loginPrompt: ${passed} checks passed`);
  process.exit(process.exitCode || 0);
})();
