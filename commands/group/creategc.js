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
    name: 'creategc',
    aliases: ['creategroup', 'newgc', 'newgroup'],
    category: 'group',
    reactions: { start: '🌙' },
    description: 'Create a new WhatsApp group.',
    usage: '.creategc <name>',
    ownerOnly: true,

    async execute(bot, m, args) {
        const groupName = args.join(' ').trim();
        if (!groupName) return m.reply(`Usage: ${bot.prefix}creategc <group name>`);

        try {
            const result = await bot.sock.groupCreate(groupName, []);
            const groupJid = result.id || result.gid;

            let link = null;
            try {
                const code = await bot.sock.groupInviteCode(groupJid);
                link = `https://chat.whatsapp.com/${code}`;
            } catch {}

            await m.reply(`Group "${result.subject}" created.${link ? `\n${link}` : ''}`);
        } catch (err) {
            await m.reply(`Failed to create group: ${err.message}`);
        }
    },
};
