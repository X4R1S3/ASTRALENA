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

const axios = require('axios');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'gppp',
    aliases: ['groupppp', 'groupppic'],
    category: 'group',
    reactions: { start: '🥭' },
    description: "Send this group's profile picture to your DM.",
    groupOnly: true,

    async execute(bot, m) {
        try {
            const meta = await bot.sock.groupMetadata(m.chat);
            const url = await bot.sock.profilePictureUrl(m.chat, 'image');
            const res = await axios.get(url, { responseType: 'arraybuffer' });
            await bot.sendMessage(m.sender, {
                image: Buffer.from(res.data),
                caption: meta.subject || 'Group',
            });
            await m.reply('Sent to your DM.');
        } catch {
            await m.reply('This group has no profile picture.');
        }
    },
};
