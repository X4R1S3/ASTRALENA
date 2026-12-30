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

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const upd = require('../commands/owner/update.js')._helpers;
const ROOT = path.join(__dirname, '..');


test('updater defaults to the real repository', () => {
  const cfg = upd.getCfg({ config: {} });
  assert.equal(cfg.owner, 'X4R1S3');
  assert.equal(cfg.repo, 'ASTRALENA');
  assert.equal(cfg.branch, 'main');
});

test('applyUpdate uses the tree-diff collector, not a single compare', () => {
  const src = fs.readFileSync(path.join(ROOT, 'commands/owner/update.js'), 'utf8');
  assert.ok(src.includes('collectChangedFiles(cfg, curr, latest)'));
  assert.ok(src.includes('/git/trees/'));
  assert.ok(src.includes('?recursive=1'));
  assert.ok(src.includes('if (!failed.length) await fs.writeFile(VERSION_FILE, latest.sha)'));
  assert.ok(src.includes('empty download'));
});

test('helpers are exported for startupUpdate and tests', () => {
  assert.equal(typeof upd.collectChangedFiles, 'function');
  assert.equal(typeof upd.compareFiles, 'function');
  assert.equal(typeof upd.getCfg, 'function');
  assert.equal(typeof upd.applyUpdate, 'function');
});

test('isSkipped still protects local state', () => {
  assert.equal(upd.isSkipped('database/variables.json'), true);
  assert.equal(upd.isSkipped('session/creds.json'), true);
  assert.equal(upd.isSkipped('.env'), true);
  assert.equal(upd.isSkipped('lib/captionEngine.js'), false);
  assert.equal(upd.isSkipped('commands/owner/update.js'), false);
});
