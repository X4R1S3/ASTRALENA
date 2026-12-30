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
const subscribedAt = new Map();

const RESUBSCRIBE_EVERY_MS = 10 * 60 * 1000;

const ONLINE_STATUSES = new Set(['available', 'composing', 'recording']);

function recordPresence(groupJid, participantJid, presenceType) {
    if (!groupJid || !participantJid || !presenceType) return;
    let g = groups.get(groupJid);
    if (!g) { g = new Map(); groups.set(groupJid, g); }

    const now = Date.now();
    const entry = g.get(participantJid) || { lastOnlineAt: 0, lastStatus: null, lastUpdate: 0 };
    entry.lastStatus = presenceType;
    entry.lastUpdate = now;
    if (ONLINE_STATUSES.has(presenceType)) entry.lastOnlineAt = now;
    g.set(participantJid, entry);
}

function getRecentlyOnline(groupJid, maxAgeMs) {
    const g = groups.get(groupJid);
    if (!g) return [];
    const cutoff = Date.now() - maxAgeMs;
    const out = [];
    for (const [jid, entry] of g.entries()) {
        if (entry.lastOnlineAt >= cutoff) out.push({ jid, lastOnlineAt: entry.lastOnlineAt });
    }
    return out.sort((a, b) => b.lastOnlineAt - a.lastOnlineAt);
}

function getOffline(groupJid, minAgeMs, participantJids) {
    const g = groups.get(groupJid);
    const cutoff = Date.now() - minAgeMs;
    const out = [];
    for (const jid of participantJids) {
        const entry = g?.get(jid);
        const lastOnlineAt = entry?.lastOnlineAt || 0;
        if (lastOnlineAt < cutoff) out.push({ jid, lastOnlineAt });
    }
    return out.sort((a, b) => a.lastOnlineAt - b.lastOnlineAt);
}

async function ensureSubscribed(sock, groupJid) {
    if (!sock?.presenceSubscribe || !groupJid) return;
    const last = subscribedAt.get(groupJid) || 0;
    if (Date.now() - last < RESUBSCRIBE_EVERY_MS) return;
    subscribedAt.set(groupJid, Date.now());
    try { await sock.presenceSubscribe(groupJid); } catch {}
}

module.exports = { recordPresence, getRecentlyOnline, getOffline, ensureSubscribed };
