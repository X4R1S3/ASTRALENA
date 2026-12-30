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

const { getContentType } = require('../../lib/baileys');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'kickr',
    aliases: ['kickreply', 'mkick'],
    category: 'admin',
    reactions: { start: '😺' },
    description: 'Reply to a message that mentions people, and this removes every one of them from the group — except that message\'s own sender.',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const ctx = m.contextInfo || m.msg?.contextInfo || {};
        const quotedMsg = ctx.quotedMessage;
        if (!quotedMsg) {
            return m.reply(`Reply to a message that mentions the members you want removed.\nUsage: reply, then send ${bot.prefix}kickr`);
        }

        let mentioned = [];
        try {
            const qType = getContentType(quotedMsg);
            const qContent = quotedMsg[qType];
            mentioned = qContent?.contextInfo?.mentionedJid || [];
        } catch {}

        if (!mentioned.length) {
            return m.reply('The replied message has no mentioned members to remove.');
        }

        const quotedSender = (ctx.participant || '').replace(/:[0-9]+@/, '@');
        const botJid = (bot.sock.user?.id || '').replace(/:[0-9]+@/, '@');

        const targets = [...new Set(mentioned)].filter(jid =>
            jid !== quotedSender &&
            jid !== m.sender &&
            jid !== botJid
        );

        if (!targets.length) {
            return m.reply('Nothing to remove — everyone mentioned is protected (the quoted message\'s sender, you, or the bot).');
        }

        if (!(await bot.permission.isBotAdmin(m.chat).catch(() => false))) {
            return m.reply('❌ I need to be a group admin to remove members.');
        }

        try {
            await bot.sock.groupParticipantsUpdate(m.chat, targets, 'remove');
            return bot.sendMessage(m.chat, {
                text: `✅ Removed ${targets.length} mentioned member(s) from the replied message.`,
                mentions: targets
            });
        } catch (err) {
            return m.reply(`❌ Failed to remove members: ${err.message}`);
        }
    }
};
                           
