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


const groups = new Map();

function normalizeJid(jid) {
    return String(jid || '').replace(/:[0-9]+@/, '@');
}

function recordActivity(groupJid, participantJid) {
    groupJid = normalizeJid(groupJid);
    participantJid = normalizeJid(participantJid);
    if (!groupJid || !participantJid) return;
    let g = groups.get(groupJid);
    if (!g) { g = new Map(); groups.set(groupJid, g); }
    g.set(participantJid, Date.now());
}

function getRecentlyActive(groupJid, maxAgeMs) {
    const g = groups.get(normalizeJid(groupJid));
    if (!g) return [];
    const cutoff = Date.now() - maxAgeMs;
    const out = [];
    for (const [jid, lastMessageAt] of g.entries()) {
        if (lastMessageAt >= cutoff) out.push({ jid, lastMessageAt });
    }
    return out;
}

function getInactive(groupJid, minAgeMs, participantJids) {
    const g = groups.get(normalizeJid(groupJid));
    const cutoff = Date.now() - minAgeMs;
    const out = [];
    for (const rawJid of participantJids) {
        const jid = normalizeJid(rawJid);
        const lastMessageAt = g?.get(jid) || 0;
        if (lastMessageAt < cutoff) out.push({ jid, lastMessageAt });
    }
    return out;
}

module.exports = { recordActivity, getRecentlyActive, getInactive, normalizeJid };
      
