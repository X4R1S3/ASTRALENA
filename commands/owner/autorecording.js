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
    name: 'autorecording',
    aliases: ['recording', 'autorecord'],
    category: 'owner',
    reactions: { start: '⚙️' },
    ownerOnly: true,
    description: 'Toggle automatic recording presence',

    async execute(bot, m, args) {
        const value = String(args[0] || '').toLowerCase();
        if (!['on', 'off'].includes(value)) return m.reply(`Usage: ${bot.prefix}autorecording on/off`);
        bot.config.autoRecording = value === 'on';
        if (bot.config.autoRecording) bot.config.autoRecordTyping = false;
        fs.writeFileSync('./config.json', JSON.stringify(bot.config, null, 2));
        return m.reply(`Auto recording: ${bot.config.autoRecording ? 'ON' : 'OFF'}`);
    },
};
