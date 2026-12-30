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

const assert = require('node:assert');
const path = require('node:path');

const modPath = path.join(__dirname, '../commands/media/tomp3.js');

try {
  const mod = require(modPath);
  assert.ok(mod && typeof mod.execute === 'function');
  console.log('tomp3 command loaded successfully');
} catch (err) {
  console.error('Missing tomp3 command:', err.message);
  process.exit(1);
}
