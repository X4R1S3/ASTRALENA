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
    name: 'revoke',
    aliases: ['resetlink', 'newlink', 'revokelink'],
    category: 'group',
    reactions: { start: '☕' },
    description: 'Revoke and renew the group invite link.',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m) {
        try {
            const newCode = await bot.sock.groupRevokeInvite(m.chat);
            const link = `https://chat.whatsapp.com/${newCode}`;
            await m.reply(`Link revoked and renewed:\n${link}`);
        } catch (err) {
            await m.reply(`Failed to revoke link — make sure I'm an admin.\n${err.message}`);
        }
    },
};
