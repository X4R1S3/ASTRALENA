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


const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { acquireProcessLock, releaseProcessLock } = require('../lib/processLock');

function mkTestDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'astralena-processlock-test-'));
}

let passed = 0;
function check(label, fn) {
  try {
    fn();
    passed++;
    console.log(`  ok - ${label}`);
  } catch (err) {
    console.error(`  FAIL - ${label}`);
    console.error(`    ${err.message}`);
    process.exitCode = 1;
  }
}

console.log('processLock tests:');

check('acquires a fresh lock when none exists', () => {
  const dir = mkTestDir();
  const result = acquireProcessLock(dir);
  assert.strictEqual(result.ok, true);
  const lockContent = fs.readFileSync(path.join(dir, '.astralena.lock'), 'utf8').trim();
  assert.strictEqual(lockContent.split(':')[0], String(process.pid));
});

check('a second acquire from the SAME process (our own PID) succeeds', () => {
  const dir = mkTestDir();
  acquireProcessLock(dir);
  const second = acquireProcessLock(dir);
  assert.strictEqual(second.ok, true, 'the same process re-acquiring its own lock must not be refused');
});

check('refuses to start when another LIVE pid holds the lock', () => {
  const dir = mkTestDir();
  const { spawnSync } = require('child_process');
  const helper = require('child_process').spawn(process.execPath, ['-e', 'setTimeout(()=>{}, 5000)']);
  try {
    fs.writeFileSync(path.join(dir, '.astralena.lock'), String(helper.pid));
    const result = acquireProcessLock(dir);
    assert.strictEqual(result.ok, false, 'must refuse when a different live pid holds the lock');
    assert.strictEqual(result.holderPid, helper.pid);
  } finally {
    helper.kill();
  }
});

check('takes over a stale lock left by a dead pid', () => {
  const dir = mkTestDir();
  const deadPid = 999999;
  fs.writeFileSync(path.join(dir, '.astralena.lock'), String(deadPid));
  const result = acquireProcessLock(dir);
  assert.strictEqual(result.ok, true, 'a dead pid lock must be treated as stale and taken over');
  const lockContent = fs.readFileSync(path.join(dir, '.astralena.lock'), 'utf8').trim();
  assert.strictEqual(lockContent.split(':')[0], String(process.pid));
});

check('release removes a lock we own', () => {
  const dir = mkTestDir();
  acquireProcessLock(dir);
  releaseProcessLock(dir);
  assert.ok(!fs.existsSync(path.join(dir, '.astralena.lock')), 'lock file should be gone after release');
});

check('release does NOT remove a lock now owned by someone else', () => {
  const dir = mkTestDir();
  acquireProcessLock(dir);
  fs.writeFileSync(path.join(dir, '.astralena.lock'), '424242');
  releaseProcessLock(dir);
  assert.ok(fs.existsSync(path.join(dir, '.astralena.lock')), 'release must not blow away a lock it no longer owns');
});

console.log(`\n${passed} check(s) passed.`);
if (process.exitCode) {
  console.error('SOME TESTS FAILED');
  process.exit(1);
}
