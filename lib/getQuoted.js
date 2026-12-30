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

function getQuoted(bot, m) {
    const ctx = m.msg?.contextInfo;
    if (!ctx?.stanzaId || !ctx?.quotedMessage) return null;

    const participant = ctx.participant || m.chat;
    const key = {
        remoteJid: m.chat,
        id: ctx.stanzaId,
        fromMe: bot.permission?.isOwner
            ? bot.permission.isOwner(participant)
            : false,
        participant,
    };

    return { message: ctx.quotedMessage, key };
}

module.exports = { getQuoted };
