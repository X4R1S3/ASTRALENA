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
const vo = require('./viewOnce');
const store = require('./messageStore');

const FILE = path.join(__dirname, '..', 'database', 'vvreact.json');
const clean = (emoji) => String(emoji || '').replace(/\uFE0F|[\u{1F3FB}-\u{1F3FF}]/gu, '');

function getEmoji() {
    try { return JSON.parse(fs.readFileSync(FILE, 'utf8')).emoji || ''; } catch { return ''; }
}
function setEmoji(emoji) {
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, JSON.stringify({ emoji }));
}

async function handleReaction(bot, msg) {
    const reaction = msg.message?.reactionMessage;
    const want = clean(getEmoji());
    if (!reaction?.key?.id || !want || clean(reaction.text) !== want) return false;
    const sender = msg.key.participantAlt || msg.key.participant || msg.key.remoteJid;
    if (!msg.key.fromMe && !bot.permission.isOwner(sender)) return false;
    try {
        const original = store.getMessage({ remoteJid: msg.key.remoteJid, id: reaction.key.id });
        const found = original && vo.extractViewOnce(original.message);
        const owner = vo.ownerJid(bot);
        if (!found || !owner) return false;
        await vo.sendUnlocked(bot, owner, found, await vo.download(found), vo.CAPTION_VV);
        return true;
    } catch (error) {
        console.error('[vv react]', error.message);
        return false;
    }
}

module.exports = { getEmoji, setEmoji, handleReaction };
