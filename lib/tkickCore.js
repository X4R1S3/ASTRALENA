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

const gt = require('./groupTools');

function _clean(j) { return String(j || '').replace(/:[0-9]+@/, '@'); }

async function _tryAdd(bot, chat, jid) {
    try {
        const res = await bot.sock.groupParticipantsUpdate(chat, [jid], 'add');
        if (Array.isArray(res) && res.length) return String(res[0].status) === '200';
        return true;
    } catch { return false; }
}

async function onTimerJob(bot, job) {
    const chat = job.chat;
    const jid  = job.target;
    const alt  = job.alt || null;
    const who  = `@${_clean(jid).split('@')[0]}`;
    const tag  = [jid];

    if (!(await bot.permission.isBotAdmin(chat).catch(() => false))) {
        return bot.sendMessage(chat, {
            text: `⚠️ Couldn't add ${who} back — I'm no longer an admin here.`,
            mentions: tag,
        }).catch(() => {});
    }

    let added = await _tryAdd(bot, chat, jid);
    if (!added && alt) added = await _tryAdd(bot, chat, alt);

    if (added) {
        return bot.sendMessage(chat, { text: `✅ ${who} has been added back.`, mentions: tag }).catch(() => {});
    }

    let sentInvite = false;
    try {
        const code = await bot.sock.groupInviteCode(chat);
        if (code) {
            await bot.sendMessage(alt || jid, { text: `You were removed from the group for a while. You can join back here:\nhttps://chat.whatsapp.com/${code}` });
            sentInvite = true;
        }
    } catch {}

    return bot.sendMessage(chat, {
        text: sentInvite
            ? `⚠️ Couldn't add ${who} directly (their privacy settings) — I sent them the invite link instead.`
            : `⚠️ Couldn't add ${who} back.`,
        mentions: tag,
    }).catch(() => {});
}

module.exports = { onTimerJob };

