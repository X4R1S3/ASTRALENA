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
    name: 'poll',
    aliases: ['createpoll', 'vote'],
    category: 'group',
    reactions: { start: '🍫' },
    description: 'Create a native WhatsApp poll.',
    usage: '.poll Question | Option1 | Option2 (prefix with "multi" for multi-select)',
    groupOnly: true,

    async execute(bot, m, args) {
        let isMulti = false;
        let fullText = args.join(' ').trim();

        if (fullText.toLowerCase().startsWith('multi ')) {
            isMulti = true;
            fullText = fullText.slice(6).trim();
        }

        const parts = fullText.split('|').map(p => p.trim()).filter(Boolean);
        if (parts.length < 3) {
            return m.reply(`Usage: ${bot.prefix}poll Question | Option1 | Option2`);
        }

        const question = parts[0];
        const options = parts.slice(1);
        if (options.length > 12) return m.reply('Maximum 12 options.');
        if (question.length > 255) return m.reply('Question too long (max 255 characters).');

        try {
            await bot.sock.sendMessage(m.chat, {
                poll: {
                    name: question,
                    values: options,
                    selectableCount: isMulti ? 0 : 1,
                },
            });
        } catch (err) {
            await m.reply(`Failed to create poll: ${err.message}`);
        }
    },
};
