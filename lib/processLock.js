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

const STALE_LOCK_MS = 60 * 1000;

function _isPidAlive(pid) {
  if (!pid || Number.isNaN(pid)) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err.code === "EPERM";
  }
}

function acquireProcessLock(sessionDir) {
  fs.mkdirSync(sessionDir, { recursive: true });
  const lockPath = path.join(sessionDir, ".astralena.lock");

  let existing = null;
  try {
    existing = fs.readFileSync(lockPath, "utf8").trim();
  } catch {}

  if (existing) {
    const [pidPart, tsPart] = existing.split(":");
    const holderPid = parseInt(pidPart, 10);
    const hasTimestamp = tsPart !== undefined && !Number.isNaN(parseInt(tsPart, 10));
    const ageMs = hasTimestamp ? Date.now() - parseInt(tsPart, 10) : null;
    const tooOld = ageMs !== null && ageMs >= STALE_LOCK_MS;

    if (holderPid !== process.pid && _isPidAlive(holderPid) && !tooOld) {
      return {
        ok: false,
        reason:
          `Another process (pid ${holderPid}) already holds the lock on ` +
          `${sessionDir}. Two bots must never share one session directory ` +
          `— stop the other process (or delete ${lockPath} only if you are ` +
          `certain it is not actually running) before starting this one.`,
        holderPid,
      };
    }
  }

  fs.writeFileSync(lockPath, `${process.pid}:${Date.now()}`);
  return { ok: true };
}

function releaseProcessLock(sessionDir) {
  const lockPath = path.join(sessionDir, ".astralena.lock");
  try {
    const held = fs.readFileSync(lockPath, "utf8").trim();
    const [pidPart] = held.split(":");
    if (pidPart === String(process.pid)) fs.unlinkSync(lockPath);
  } catch {}
}

module.exports = { acquireProcessLock, releaseProcessLock };
