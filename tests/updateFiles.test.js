'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

const upd = require('../commands/owner/update.js')._helpers;
const ROOT = path.join(__dirname, '..');

// Regression history:
//  1. GitHub caps compare.files at 300. A 482-file update (the caption-
//     engine commit) silently dropped lib/captionEngine.js while the
//     command files requiring it updated fine → "Cannot find module
//     .../lib/captionEngine" on boot.
//  2. Even commit-by-commit compares truncate, because ONE commit can
//     touch >300 files. The collector must diff against the full git
//     tree (trees API, uncapped) and compare blob sizes locally, which
//     also self-heals half-updated installs.
//  3. The hardcoded default repo (astralenaverified/ASTRALENA-AI) did
//     not exist; the real repo is X4R1S3/ASTRALENA.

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
  // .version must only advance on a clean run, so a failed update retries.
  assert.ok(src.includes('if (!failed.length) await fs.writeFile(VERSION_FILE, latest.sha)'));
  // Empty downloads must be rejected, never written over good files.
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
