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
const READMORE = String.fromCharCode(8206).repeat(4001);

module.exports = {
    name: 'readmore',
    aliases: ['rmore'],
    category: 'tools',
    reactions: { start: '😊' },
    description: 'Create a WhatsApp "Read more" message that hides part of the text.',
    usage: '.readmore visible text | hidden text',

    async execute(bot, m, args) {
        const query = args.join(' ');
        const [visible, hidden] = query.includes('|')
            ? query.split('|').map(part => part.trim())
            : [query.split(/\s+/)[0], query.split(/\s+/).slice(1).join(' ')];

        if (!visible || !hidden) return await m.reply(`Usage: *${bot.prefix}readmore visible text | hidden text*`);
        await m.reply(`${visible}${READMORE}${hidden}`);
    },
};
