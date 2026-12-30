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

'use strict';

const fs = require('fs-extra');
const { CAPTION } = require('../lib/captionEngine');

const DB = './database/autoleave.json';
const LEAVE_TEXT = '_Leaving now..._';

const handled = new Map();

function isEnabled() {
    try { return JSON.parse(fs.readFileSync(DB, 'utf8')).enabled === true; }
    catch { return false; }
}

function setEnabled(on) {
    fs.ensureDirSync('./database');
    fs.writeFileSync(DB, JSON.stringify({ enabled: !!on }, null, 2));
}

async function leaveGroup(bot, groupId) {
    const now = Date.now();
    for (const [k, t] of handled) if (now - t > 5 * 60 * 1000) handled.delete(k);
    if (handled.has(groupId)) return true;
    handled.set(groupId, now);

    await new Promise((r) => setTimeout(r, 1500));
    const joinedOn = bot._joinedByCommand?.get(groupId);
    if (joinedOn && Date.now() - joinedOn < 30 * 1000) return false;

    try { await bot.sock.sendMessage(groupId, { text: LEAVE_TEXT }); } catch {}
    try {
        await bot.sock.groupLeave(groupId);
    } catch (e) {
        console.error('[AutoLeave] groupLeave failed:', e.message);
        handled.delete(groupId);
    }
    return true;
}

async function onGroupJoin(bot, groupId, participants) {
    if (!isEnabled()) return false;
    const botWasAdded = (participants || []).some((p) => {
        const ids = typeof p === 'string' ? [p] : [p?.id, p?.jid, p?.lid, p?.phoneNumber];
        return ids.some((id) => id && bot.permission?.isBotSelf(id));
    });
    if (!botWasAdded) return false;
    return await leaveGroup(bot, groupId);
}

async function onGroupUpsert(bot, group) {
    if (!isEnabled() || !group?.id) return false;
    if (!bot._openAt || Date.now() - bot._openAt < 2 * 60 * 1000) return false;
    const inGroup = (group.participants || []).some((p) => {
        const ids = [p?.id, p?.jid, p?.lid, p?.phoneNumber];
        return ids.some((id) => id && bot.permission?.isBotSelf(id));
    });
    if (!inGroup) return false;
    return await leaveGroup(bot, group.id);
}

module.exports = {
    name: 'autoleave',
    aliases: ['autoleavegc', 'leaveonadd'],
    category: 'owner',
    reactions: { start: '🚪' },
    description: 'Auto leave: when on, the bot leaves any group it is added to',
    ownerOnly: true,

    async execute(bot, m, args) {
        const sub = (args[0] || '').toLowerCase();
        if (sub === 'on')  { setEnabled(true);  return await m.reply('Auto leave is now ON. I will leave any group I am added to.'); }
        if (sub === 'off') { setEnabled(false); return await m.reply('Auto leave is now OFF.'); }
        return await m.reply(`Auto leave is ${isEnabled() ? 'ON' : 'OFF'}.\n\nUsage:\n${bot.prefix}autoleave on\n${bot.prefix}autoleave off`);
    },

    onGroupJoin,
    onGroupUpsert,
    isEnabled,
};
