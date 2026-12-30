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

const { enrichRequests } = require('../../lib/joinRequests');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'viewrequest',
    aliases: ['requests', 'listrequests', 'pendingrequests'],
    category: 'group',
    reactions: { start: '🎮' },
    description: 'List pending group join requests as tags (not raw LID numbers).',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m) {
        try {
            const requests = await bot.sock.groupRequestParticipantsList(m.chat);
            if (!requests?.length) return m.reply('No pending join requests.');

            const enriched = await enrichRequests(bot, requests);

            const lines = enriched.map((r, i) => `${i + 1}. @${r.digits || r.rawJid.split('@')[0]}`);
            const mentions = enriched.map(r => r.phoneJid);

            await m.reply(
                `📋 Pending join requests (${enriched.length})\n\n${lines.join('\n')}\n\nUse .approve <number> / .reject <number> for one request, or .approve / .reject alone for all of them.`,
                { mentions }
            );
        } catch (err) {
            const msg = err.message?.includes('not-authorized')
                ? "I need to be an admin first."
                : err.message;
            await m.reply(`Failed: ${msg}`);
        }
    },
};
