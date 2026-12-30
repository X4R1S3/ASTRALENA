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


const fs = require('fs');
const path = require('path');
const { getTempDir } = require('./tempManager');

let config = {};
try {
  config = require('../config.json');
} catch {
  config = {};
}

const CLEANUP_INTERVAL_MS = 10 * 60 * 1000;
const FILE_AGE_THRESHOLD_MS = 30 * 60 * 1000;

const SESSION_DIR_NAME = config.sessionName || 'session';

let cleanupInterval = null;

function cleanupOldFiles(ageThresholdMs = FILE_AGE_THRESHOLD_MS) {
  try {
    const tempDir = getTempDir();
    if (!fs.existsSync(tempDir)) return;

    const now = Date.now();
    let deletedCount = 0;
    let totalSizeFreed = 0;

    const files = fs.readdirSync(tempDir);
    for (const file of files) {
      const filePath = path.join(tempDir, file);
      try {
        const stats = fs.statSync(filePath);
        if (stats.isDirectory()) {
          if (file === SESSION_DIR_NAME || filePath.includes(SESSION_DIR_NAME)) continue;
          continue;
        }
        const fileAge = now - stats.mtimeMs;
        if (fileAge > ageThresholdMs) {
          const fileSize = stats.size;
          fs.unlinkSync(filePath);
          deletedCount++;
          totalSizeFreed += fileSize;
        }
      } catch (error) {
        if (!error.message.includes('ENOENT') && !error.message.includes('EBUSY')) {
          console.warn(`Error processing file ${filePath}:`, error.message);
        }
      }
    }

    if (deletedCount > 0) {
      const sizeMB = (totalSizeFreed / (1024 * 1024)).toFixed(2);
      console.log(`🧹 Cleanup: Deleted ${deletedCount} old temp file(s), freed ${sizeMB} MB`);
    }
  } catch (error) {
    console.error('Error during cleanup:', error.message);
  }
}

function emergencyCleanup() {
  console.log('🚨 Emergency cleanup triggered (disk full) — deleting temp files older than 5 minutes...');
  cleanupOldFiles(5 * 60 * 1000);
}

function startCleanup() {
  console.log('🧹 Starting temp file cleanup system...');
  cleanupOldFiles();
  if (cleanupInterval) clearInterval(cleanupInterval);
  cleanupInterval = setInterval(() => cleanupOldFiles(), CLEANUP_INTERVAL_MS);
  cleanupInterval.unref?.();
  console.log(`✅ Cleanup system started (runs every ${CLEANUP_INTERVAL_MS / 1000 / 60} minutes)`);
}

function stopCleanup() {
  if (cleanupInterval) {
    clearInterval(cleanupInterval);
    cleanupInterval = null;
    console.log('🛑 Cleanup system stopped');
  }
}

module.exports = {
  cleanupOldFiles,
  emergencyCleanup,
  startCleanup,
  stopCleanup,
};
