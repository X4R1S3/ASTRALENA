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
const fs = require('fs');
const path = require('path');

const ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');
const FILE = path.join(ROOT, 'database', 'restartNotice.json');
const MAX_AGE_MS = 15 * 60 * 1000;

const MESSAGES = {
    restart: '_Restart Complete ✓_\n\n*BOT IS ONLINE AGAIN ✅*',
    update: '_Restart Complete ✓_\n\n*BOT IS NOW UP TO DATE ✅*',
};

function mark(type, chat) {
    if (!MESSAGES[type] || !chat) return false;
    try {
        fs.mkdirSync(path.dirname(FILE), { recursive: true });
        fs.writeFileSync(FILE, JSON.stringify({ type, chat, at: Date.now() }));
        return true;
    } catch { return false; }
}

async function deliver(bot) {
    let note;
    try {
        note = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    } catch { return false; }
    try { fs.unlinkSync(FILE); } catch {   }
    if (!note?.chat || !MESSAGES[note.type] || Date.now() - (note.at || 0) > MAX_AGE_MS) return false;
    try {
        await bot.sock.sendMessage(note.chat, { text: MESSAGES[note.type] });
        return true;
    } catch (e) {
        console.error('[restart notice]', e.message);
        return false;
    }
}

module.exports = { mark, deliver, MESSAGES, FILE };
