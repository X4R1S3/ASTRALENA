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


async function canTag(bot, m) {
    const mode = String(bot.config?.mode || 'public').toLowerCase();
    if (mode === 'public') return true;
    const isAdmin = await bot.permission.isAdmin(m.chat, m.sender, m._participantRaw).catch(() => false);
    const isMod = bot.permission.isMod(m.sender, m._participantRaw);
    const isSudo = bot.permission.isSudo(m.sender, m._participantRaw);
    return !!(isAdmin || isMod || isSudo);
}

function quotedText(m) {
    const q = m.quoted;
    if (!q) return '';
    if (typeof q.msg === 'string') return q.msg.trim();
    return String(
        q.text ||
        q.message?.conversation ||
        q.message?.extendedTextMessage?.text ||
        q.caption || ''
    ).trim();
}

async function participantIds(bot, jid) {
    const metadata = await bot.sock.groupMetadata(jid);
    return {
        metadata,
        ids: (metadata.participants || []).map(p => p.id || p.jid || p.phoneNumber).filter(Boolean),
    };
}

async function sendGroupTag(bot, m, subject) {
    const { ids } = await participantIds(bot, m.chat);
    return bot.sock.sendMessage(m.chat, {
        text: '@' + m.chat,
        contextInfo: {
            mentionedJid: ids,
            groupMentions: [{ groupJid: m.chat, groupSubject: subject }],
        },
    });
}

module.exports = { canTag, quotedText, participantIds, sendGroupTag };
                                                                                           
