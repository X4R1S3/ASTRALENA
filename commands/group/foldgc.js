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

const EXPIRES_MS = 2 * 60 * 1000;

function pending(bot) {
    if (!bot._foldgcPending) bot._foldgcPending = new Map();
    return bot._foldgcPending;
}

async function fold(bot, m) {
    let meta;
    try { meta = await bot.sock.groupMetadata(m.chat); }
    catch (err) { return m.reply(`❌ Couldn't read the group: ${err.message}`); }

    const list = await gt.listParticipants(bot, m, meta);
    const targets = list.filter(x => !x.bot).map(x => x.id).filter(Boolean);

    await m.reply('_𝌫 folding group..._').catch(() => {});

    try { if (targets.length) await gt.updateMany(bot, m.chat, targets, 'remove'); }
    catch (err) { console.error('[foldgc] remove failed:', err.message); }

    try { await bot.sock.groupLeave(m.chat); }
    catch (err) { console.error('[foldgc] leave failed:', err.message); }
}

async function confirmIfPending(bot, m, text) {
    if (!m.isGroup) return false;
    const answer = String(text || '').trim().toLowerCase();
    if (answer !== 'yes' && answer !== 'no') return false;

    const map = pending(bot);
    const until = map.get(m.chat);
    if (!until) return false;
    if (Date.now() > until) { map.delete(m.chat); return false; }

    let allowed = false;
    try { allowed = !!(m.key?.fromMe || bot.permission.isMod(m.sender, m._participantRaw)); } catch {}
    if (!allowed) return false;

    map.delete(m.chat);
    if (answer === 'no') { await m.reply('Cancelled.').catch(() => {}); return true; }

    if (!(await bot.permission.isBotAdmin(m.chat).catch(() => false))) {
        await m.reply('❌ I need to be a group admin to fold the group.').catch(() => {});
        return true;
    }
    await fold(bot, m);
    return true;
}

module.exports = {
    name: 'foldgc',
    aliases: ['foldgroup', 'delgc', 'deletegc', 'dgc'],
    category: 'group',
    reactions: { start: '🍓' },
    description: 'Remove every single person from the group, including the bot. Asks for a "yes" first. Irreversible.',
    groupOnly: true,
    ownerOnly: true,

    confirmIfPending,

    async execute(bot, m) {
        if (!(await bot.permission.isBotAdmin(m.chat).catch(() => false))) {
            return m.reply('❌ I need to be a group admin to fold the group.');
        }
        pending(bot).set(m.chat, Date.now() + EXPIRES_MS);
        return m.reply('⚠️ This action is irreversible. Every member will be removed and I will leave the group.\n\nReply *yes* to confirm.');
    },
};
    
