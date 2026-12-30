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
    name: 'getjids',
    aliases: ['jids'],
    category: 'group',
    reactions: { start: '🍑' },
    description: 'List all member JIDs in the current group.',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m) {
        try {
            const metadata = await bot.sock.groupMetadata(m.chat);
            const jids = metadata.participants
                .map(p => p.id || p.jid || p.phoneNumber)
                .filter(Boolean)
                .sort();

            const text = `*Group JIDs (${jids.length})*\n\n${jids.join('\n')}`;
            await m.reply(text.length > 4000 ? `${text.slice(0, 3900)}\n\n...truncated` : text);
        } catch (err) {
            await m.reply(`Failed: ${err.message}`);
        }
    },
};
