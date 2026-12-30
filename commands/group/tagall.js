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

const { canTag, quotedText, participantIds } = require('../../lib/groupTag');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'tagall',
    aliases: ['tag'],
    category: 'group',
    reactions: { start: '🎾' },
    description: 'List and tag every member in the group.',
    usage: '.tagall [message]  (or reply to a message)',
    groupOnly: true,

    async execute(bot, m, args) {
        try {
            if (!(await canTag(bot, m))) {
                return m.reply('❌ Only group admins, mods, or sudo users can use .tagall while the bot is private.');
            }

            const { metadata, ids } = await participantIds(bot, m.chat);
            const message = (args || []).join(' ').trim() || quotedText(m);

            let text = `❴ 𝌆 *TAGALL* 𝌆 ❵\n*Message:* ${message || 'blank'}\n*Caller:* @${String(m.sender).split('@')[0]}\n\n`;
            (metadata.participants || []).forEach((p, i) => {
                const id = p.id || p.jid || p.phoneNumber;
                if (id) text += `➪ ${i + 1}. @${String(id).split('@')[0]}\n`;
            });

            await bot.sock.sendMessage(m.chat, { text: text.trim(), mentions: [...new Set([m.sender, ...ids])] });
        } catch (error) {
            await m.reply(`❌ Failed to tag everyone: ${error.message}`);
        }
    },
};
