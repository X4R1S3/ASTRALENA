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


const _digits = j => String(j || '').replace(/:[0-9]+@/, '@').split('@')[0].replace(/[^0-9]/g, '');
const _clean  = j => String(j || '').replace(/:[0-9]+@/, '@');
const sleep   = ms => new Promise(r => setTimeout(r, ms));

async function formsOf(bot, p) {
    const forms = new Set([p.id, p.lid, p.jid, p.phoneNumber].filter(Boolean).map(_clean));
    const lidMap = bot?.sock?.signalRepository?.lidMapping;
    try {
        for (const f of [...forms]) {
            if (f.endsWith('@lid') && lidMap?.getPNForLID) {
                const pn = await lidMap.getPNForLID(f);
                if (pn) forms.add(_clean(pn));
            }
        }
    } catch {}
    return [...forms];
}

function botForms(bot) {
    return [bot.sock?.user?.id, bot.sock?.user?.lid].filter(Boolean).map(_clean);
}

function isBot(bot, forms) {
    const mine = botForms(bot).map(_digits).filter(Boolean);
    return forms.some(f => mine.includes(_digits(f)));
}

function isOwnerForms(bot, forms) {
    try { return forms.some(f => bot.permission.isOwner(f)); } catch { return false; }
}

function isSender(m, forms) {
    const mine = [m.sender, m._participantRaw, m.key?.participant].filter(Boolean).map(_digits).filter(Boolean);
    return forms.some(f => mine.includes(_digits(f)));
}

function isPrivileged(bot, m) {
    try {
        return !!(m.key?.fromMe || bot.permission.isMod(m.sender, m._participantRaw));
    } catch { return false; }
}

async function listParticipants(bot, m, meta) {
    const out = [];
    for (const p of meta.participants || []) {
        const forms = await formsOf(bot, p);
        out.push({
            p,
            id: p.id || p.jid || p.phoneNumber,
            forms,
            bot: isBot(bot, forms),
            owner: isOwnerForms(bot, forms),
            sender: m ? isSender(m, forms) : false,
            admin: p.admin === 'admin',
            superadmin: p.admin === 'superadmin',
        });
    }
    return out;
}

async function updateMany(bot, chat, jids, action, { batch = 25, pauseMs = 700 } = {}) {
    let done = 0, failed = 0;
    for (let i = 0; i < jids.length; i += batch) {
        const chunk = jids.slice(i, i + batch);
        try {
            const res = await bot.sock.groupParticipantsUpdate(chat, chunk, action);
            if (Array.isArray(res) && res.length) {
                for (const r of res) (String(r.status) === '200' ? done++ : failed++);
            } else {
                done += chunk.length;
            }
        } catch {
            failed += chunk.length;
        }
        if (i + batch < jids.length) await sleep(pauseMs);
    }
    return { done, failed };
}

module.exports = {
    sleep, formsOf, botForms, isBot, isOwnerForms, isSender, isPrivileged,
    listParticipants, updateMany,
};
