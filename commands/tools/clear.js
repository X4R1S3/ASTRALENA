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

const { CAPTION } = require('../../lib/captionEngine');
module.exports = {
    name: 'clearchat',
    aliases: ['clear', 'clr', 'wipe'],
    category: 'tools',
    description: "Clear this chat the same way WhatsApp's own Clear chat button does (bot's own view only) — .wipe",
    ownerOnly: true,
    reactions: { start: '💪' },

    async execute(bot, m) {
        try {
            await bot.sock.chatModify(
                {
                    delete: true,
                    lastMessages: [{
                        key: m.key,
                        messageTimestamp: m._raw?.messageTimestamp,
                    }],
                },
                m.chat,
            );
        } catch (err) {
            console.error('[clearchat] chatModify failed:', err.message);
            return m.reply('⚠️ Could not clear this chat — WhatsApp rejected the request.');
        }

        await new Promise(resolve => setTimeout(resolve, 3000));

        await bot.sendMessage(m.chat, { text: '_chat cleared_' });
    },
};
