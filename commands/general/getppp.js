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

const { resolveLookupTarget, getProfilePictureUrl } = require('../../lib/lookupTarget');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'getppp',
    aliases: ['ppdm', 'profilepicdm'],
    category: 'general',
    reactions: { start: '⭐' },
    description: 'Get a user profile picture and send it to owner DM — .getppp 234xxxxxxxxxx | .getppp @user | reply to their message',

    async execute(bot, m, args) {
        const { jid: target, invalid } = resolveLookupTarget(m, args);
        if (invalid) return m.reply(`That number doesn't look right.\nExample: ${bot.prefix}getppp 2349035671379`);

        try {
            const ppUrl   = await getProfilePictureUrl(bot, target);
            const ownerDM = bot.config.owner.number;
            const sent = await bot.sendMessage(ownerDM, {
                image:   { url: ppUrl },
                caption: `_profile picture of_ @${target.split('@')[0]}`,
                mentions: [target]
            });
            if (!sent) throw new Error('send failed');
            await m.reply('PROFILE PICTURE SENT TO YOUR DM');
        } catch {
            await m.reply(`Could not fetch profile picture for @${target.split('@')[0]}.\nThey may have hidden it.`, { mentions: [target] });
        }
    }
};
