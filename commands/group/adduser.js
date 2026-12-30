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
    name: 'adduser',
    aliases: ['addmember', 'gadd'],
    category: 'group',
    reactions: { start: '🔥' },
    description: 'Add a user to the group by phone number.',
    usage: '.adduser <phone number>',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m, args) {
        const raw = (args[0] || '').replace(/[^0-9]/g, '');
        if (!raw || raw.length < 7) return await m.reply(`Usage: *${bot.prefix}adduser <phone number>*\nExample: ${bot.prefix}adduser 15551234567`);

        const target = `${raw}@s.whatsapp.net`;

        try {
            await bot.sock.groupParticipantsUpdate(m.chat, [target], 'add');
            await bot.sendMessage(m.chat, {
                text: `✅ Successfully added @${raw} to the group!`,
                mentions: [target]
            });
        } catch (err) {
            await m.reply(`Failed to add user: ${err.message}`);
        }
    },
};
