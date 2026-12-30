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


const fs = require('fs-extra');
const path = require('path');

const COUNTER_PATH = path.join(__dirname, '..', 'database', 'restarts.json');

function bumpRestartCount() {
    let count = 0;
    try {
        count = JSON.parse(fs.readFileSync(COUNTER_PATH, 'utf8'))?.count || 0;
    } catch {}
    count += 1;
    try {
        fs.mkdirSync(path.dirname(COUNTER_PATH), { recursive: true });
        fs.writeFileSync(COUNTER_PATH, JSON.stringify({ count }));
    } catch (err) {
        console.error('[restartCounter] failed to persist:', err.message);
    }
    return count;
}

function getRestartCount() {
    try {
        return JSON.parse(fs.readFileSync(COUNTER_PATH, 'utf8'))?.count || 0;
    } catch {
        return 0;
    }
}

module.exports = { bumpRestartCount, getRestartCount };
