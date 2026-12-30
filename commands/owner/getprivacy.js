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
    name: 'getprivacy',
    category: 'owner',
    reactions: { start: '👋' },
    description: "Show the bot account's WhatsApp privacy settings.",
    ownerOnly: true,

    async execute(bot, m) {
        try {
            const privacy = await bot.sock.fetchPrivacySettings(true);
            await m.reply(
                `*Privacy Settings*\n\n` +
                `Online: ${privacy.online}\n` +
                `Profile: ${privacy.profile}\n` +
                `Last seen: ${privacy.last}\n` +
                `Status: ${privacy.status}\n` +
                `Read receipts: ${privacy.readreceipts}\n` +
                `Group add: ${privacy.groupadd}\n` +
                `Call add: ${privacy.calladd || 'n/a'}`
            );
        } catch (err) {
            await m.reply(`Failed to fetch privacy settings: ${err.message}`);
        }
    },
};
