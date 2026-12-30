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


const fs = require("fs");
const path = require("path");

const STALE_FILE_PATTERNS = [/^app-state-sync-version-.*\.json$/i];

const DEFAULT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function _isAllowlisted(filename) {
  return STALE_FILE_PATTERNS.some((re) => re.test(filename));
}

function cleanupStaleAppStateFiles(sessionDir, opts = {}) {
  const maxAgeMs = typeof opts.maxAgeMs === "number" ? opts.maxAgeMs : DEFAULT_MAX_AGE_MS;
  const dryRun = !!opts.dryRun;
  const result = { scanned: 0, deleted: 0, skipped: 0, bytesFreed: 0, errors: 0 };

  let entries;
  try {
    fs.mkdirSync(sessionDir, { recursive: true });
    entries = fs.readdirSync(sessionDir);
  } catch (err) {
    if (err.code === "ENOENT") return result;
    console.error(`[sessionCleanup] could not read ${sessionDir}: ${err.message}`);
    result.errors++;
    return result;
  }

  const now = Date.now();

  for (const name of entries) {
    result.scanned++;

    if (!_isAllowlisted(name)) {
      result.skipped++;
      continue;
    }

    const filePath = path.join(sessionDir, name);
    let stats;
    try {
      stats = fs.statSync(filePath);
    } catch (err) {
      if (err.code !== "ENOENT") result.errors++;
      continue;
    }

    if (!stats.isFile()) {
      result.skipped++;
      continue;
    }

    const age = now - stats.mtimeMs;
    if (age <= maxAgeMs) {
      result.skipped++;
      continue;
    }

    if (dryRun) {
      result.deleted++;
      result.bytesFreed += stats.size;
      continue;
    }

    try {
      fs.unlinkSync(filePath);
      result.deleted++;
      result.bytesFreed += stats.size;
    } catch (err) {
      if (err.code !== "ENOENT") {
        console.error(`[sessionCleanup] failed to delete ${name}: ${err.message}`);
        result.errors++;
      }
    }
  }

  console.log(
    `[sessionCleanup] scanned=${result.scanned} deleted=${result.deleted} ` +
      `skipped=${result.skipped} bytesFreed=${result.bytesFreed} errors=${result.errors}` +
      (dryRun ? " (dry-run)" : ""),
  );

  return result;
}

module.exports = { cleanupStaleAppStateFiles, STALE_FILE_PATTERNS, DEFAULT_MAX_AGE_MS };
