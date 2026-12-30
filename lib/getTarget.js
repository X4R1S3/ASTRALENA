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

function getTarget(m) {
    if (m.mentions && m.mentions.length > 0) {
        return m.mentions[0].replace(/:[0-9]+@/, '@');
    }

    const ctx = m.msg?.contextInfo;
    if (ctx) {
        const participant = ctx.participant || ctx.remoteJid || null;
        if (participant) return participant.replace(/:[0-9]+@/, '@');
    }

    return null;
}

async function resolveTargets(bot, m) {
    const primary = getTarget(m);
    if (!primary) return [];

    const forms = new Set([primary]);
    const lidMap = bot?.sock?.signalRepository?.lidMapping;

    try {
        if (primary.endsWith('@lid') && lidMap?.getPNForLID) {
            const pn = await lidMap.getPNForLID(primary);
            if (pn) forms.add(pn.replace(/:[0-9]+@/, '@'));
        } else if (primary.endsWith('@s.whatsapp.net') && lidMap?.getLIDForPN) {
            const lid = await lidMap.getLIDForPN(primary);
            if (lid) forms.add(lid.replace(/:[0-9]+@/, '@'));
        }
    } catch {}

    return [...forms];
}

module.exports = { getTarget, resolveTargets };
