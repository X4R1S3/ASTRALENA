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

const gt = require('../../lib/groupTools');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'del',
    aliases: [],
    category: 'owner',
    reactions: { start: '✅' },
    ownerOnly: true,
    description: 'Reply to a message to delete it (bot admin: also removes your .del; not admin: only the bot\'s own messages)',

    async execute(bot, m) {
        const q = m.quoted;
        if (!q?.key?.id) return m.reply(`Reply to the message you want to delete.\nExample: reply to it with ${bot.prefix}del`);

        let botIsAdmin = false;
        if (m.isGroup) {
            try { botIsAdmin = !!(await bot.permission.isBotAdmin(m.chat)); } catch {}
        }

        const author = q.key.participant || '';
        let ownMessage = !!q.key.fromMe || (!!author && gt.isBot(bot, [author]));

        if (!ownMessage && !m.isGroup) {
            const _d = j => String(j || '').replace(/:[0-9]+@/, '@').split('@')[0].replace(/[^0-9]/g, '');
            const mine = [m.sender, m._participantRaw, m.chat, m.key?.remoteJid, m.key?.remoteJidAlt, m.key?.participant]
                .filter(Boolean).map(_d).filter(Boolean);
            const authorD = _d(author);
            ownMessage = !!authorD && !mine.includes(authorD);
        }

        if (!botIsAdmin && !ownMessage) {
            if (!m.isGroup) return;
            return m.reply("❌ I'm not an admin here, so I can only delete my own messages.");
        }

        const targetKey = ownMessage
            ? { remoteJid: m.chat, id: q.key.id, fromMe: true, ...(m.isGroup && author ? { participant: author } : {}) }
            : { remoteJid: m.chat, id: q.key.id, fromMe: false, participant: author };

        try {
            await bot.sock.sendMessage(m.chat, { delete: targetKey });
        } catch (err) {
            return m.reply(`❌ Couldn't delete it: ${err.message}`);
        }

        if (botIsAdmin) {
            try { await bot.sock.sendMessage(m.chat, { delete: m.key }); } catch {}
        }
    },
};
