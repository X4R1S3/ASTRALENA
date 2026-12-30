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
    name: 'cmdreact',
    aliases: ['commandreact'],
    category: 'bot',
    reactions: { start: '🥳' },
    description: 'Toggle command reactions',

    async execute(bot, m, args) {
        const sub = String(args[0] || '').toLowerCase();
        if (!bot.config.cmdReact) bot.config.cmdReact = { enabled: false };
        const save = () => fs.writeFileSync('./config.json', JSON.stringify(bot.config, null, 2));

        if (!sub) return m.reply(`cmd reaction ${bot.config.cmdReact.enabled ? 'on' : 'off'}`);
        if (sub === 'on') {
            bot.config.cmdReact.enabled = true;
            save();
            return m.reply('cmd reaction on');
        }
        if (sub === 'off') {
            bot.config.cmdReact.enabled = false;
            save();
            return m.reply('cmd reaction off');
        }
        return m.reply('Use cmdreact on or cmdreact off');
    },
};
