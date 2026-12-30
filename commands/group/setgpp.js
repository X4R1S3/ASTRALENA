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

const { downloadContentFromMessage, getContentType } = require('../../lib/baileys');
const { getQuoted } = require('../../lib/getQuoted');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'setgpp',
    aliases: ['setgrouppp', 'setppgroup', 'setpfp'],
    category: 'group',
    reactions: { start: '🏀' },
    description: 'Set the group profile picture (reply to an image).',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m) {
        const quoted = getQuoted(bot, m);
        const type = quoted ? getContentType(quoted.message) : null;
        if (!quoted || type !== 'imageMessage') {
            return m.reply(`Reply to an image.\nUsage: ${bot.prefix}setgpp`);
        }

        try {
            const stream = await downloadContentFromMessage(quoted.message[type], 'image');
            let buffer = Buffer.alloc(0);
            for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);

            await bot.sock.updateProfilePicture(m.chat, buffer);
            await m.reply('Group profile picture updated.');
        } catch (err) {
            await m.reply(`Failed: ${err.message}`);
        }
    },
};
