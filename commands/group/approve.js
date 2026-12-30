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

const { enrichRequests, findRequestByNumber } = require('../../lib/joinRequests');
const { CAPTION } = require('../../lib/captionEngine');

function parseCount(raw) {
    const text = String(raw ?? '').trim();
    if (!/^\d+$/.test(text)) return null;
    if (text.length >= 7) return null;
    const n = parseInt(text, 10);
    return n > 0 ? n : null;
}

module.exports = {
    name: 'approve',
    aliases: ['acceptall', 'approveall'],
    category: 'group',
    reactions: { start: '☀️' },
    description: 'Approve all pending group join requests, .approve <number> for just one, or .approve <count> (e.g. .approve 20) for the first N pending.',
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m, args) {
        try {
            const requests = await bot.sock.groupRequestParticipantsList(m.chat);
            if (!requests?.length) return m.reply('No pending join requests.');

            const target = args?.[0];

            if (target) {
                const count = parseCount(target);

                if (count !== null) {
                    const batch = requests.slice(0, count);
                    const jids = batch.map(r => r.jid);
                    await bot.sock.groupRequestParticipantsUpdate(m.chat, jids, 'approve');
                    if (count > requests.length) {
                        return m.reply(`You asked for ${count}, but only ${requests.length} request(s) were pending — approved all ${requests.length}.`);
                    }
                    return m.reply(`✅ Approved ${jids.length} of ${requests.length} requested join request(s).`);
                }

                const enriched = await enrichRequests(bot, requests);
                const match = findRequestByNumber(enriched, target);
                if (!match) return m.reply(`No pending join request from ${target}.`);

                await bot.sock.groupRequestParticipantsUpdate(m.chat, [match.rawJid], 'approve');
                return m.reply(
                    `✅ Approved @${match.digits || target}'s join request.`,
                    { mentions: [match.phoneJid] }
                );
            }

            const jids = requests.map(r => r.jid);
            await bot.sock.groupRequestParticipantsUpdate(m.chat, jids, 'approve');
            await m.reply(`Approved ${jids.length} join request(s).`);
        } catch (err) {
            const msg = err.message?.includes('not-authorized')
                ? "I need to be an admin first."
                : err.message;
            await m.reply(`Failed: ${msg}`);
        }
    },
};
