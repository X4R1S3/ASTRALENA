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
  for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { try { child.kill(sig); } catch {   } });
}
