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

const vo = require('../../lib/viewOnce');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'vv',
    aliases: ['viewonce', 'reveal'],
    category: 'general',
    reactions: { start: '🍇' },
    description: 'Decrypt a view-once message and send it in this chat',

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix;
        const found = vo.findQuoted(m);
        if (found.error === 'no-quote') {
            return await m.reply(vo.note('VV - VIEW ONCE',
                `Reply to a view-once with ${prefix}vv`,
                'to unlock it here.',
                `Use ${prefix}vvp to get it in your DM.`));
        }
        if (found.error) return await m.reply(vo.note('VV', '✘ That is not a view-once media message.'));

        try {
            const buf = await vo.download(found);
            await vo.sendUnlocked(bot, m.chat, found, buf, vo.CAPTION_VV, { quoted: m._raw || m });
        } catch (err) {
            console.error('vv error:', err);
            await m.reply(vo.errorBox('VV', err));
        }
    }
};
