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

const fs = require('fs-extra');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'react',
    aliases: ['autoreact'],
    category: 'bot',
    reactions: { start: '💀' },
    description: 'Configure auto-react',

    async execute(bot, m, args) {
        const sub  = args[0]?.toLowerCase();
        const save = () => fs.writeFileSync('./config.json', JSON.stringify(bot.config, null, 2));

        if (!bot.config.autoReact) bot.config.autoReact = { enabled: false, emoji: '❤️' };

        if (!sub) return await m.reply(
`react settings
Auto React (every message): ${bot.config.autoReact.enabled ? 'ON' : 'OFF'} | emoji: ${bot.config.autoReact.emoji}
Usage:
${bot.prefix}react auto on/off
${bot.prefix}react auto emoji 😍`);

        if (sub === 'auto') {
            const a = args[1]?.toLowerCase();
            if (a === 'on' || a === 'off') { bot.config.autoReact.enabled = (a === 'on'); save(); return await m.reply(`Auto React is now ${a.toUpperCase()}.`); }
            if (a === 'emoji' && args[2])  { bot.config.autoReact.emoji = args[2]; save(); return await m.reply(`Auto React emoji set to ${args[2]}`); }
        }
        return await m.reply(`Unknown option. Try: ${bot.prefix}react auto on`);
    }
};
