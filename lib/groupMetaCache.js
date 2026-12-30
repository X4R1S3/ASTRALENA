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

const TTL_MS = 5 * 60 * 1000;
const MAX_ENTRIES = 300;
const FETCH_TIMEOUT_MS = 10 * 1000;

const cache = new Map();
const inflight = new Map();
const attached = new WeakSet();
let lastSock = null;

function invalidate(jid) {
    const e = cache.get(jid);
    if (e) e.at = 0;
}

function clear() { cache.clear(); inflight.clear(); }

function _attach(sock) {
    if (lastSock && lastSock !== sock) clear();
    lastSock = sock;
    if (!sock?.ev?.on || attached.has(sock)) return;
    attached.add(sock);
    sock.ev.on('group-participants.update', (u) => { if (u?.id) invalidate(u.id); });
    sock.ev.on('groups.update', (list) => { for (const g of list || []) if (g?.id) invalidate(g.id); });
    sock.ev.on('groups.upsert', (list) => { for (const g of list || []) if (g?.id) invalidate(g.id); });
}

function _store(jid, meta) {
    cache.delete(jid);
    cache.set(jid, { meta, at: Date.now() });
    while (cache.size > MAX_ENTRIES) cache.delete(cache.keys().next().value);
}

function peek(botOrSock, jid) {
    const sock = botOrSock?.sock || botOrSock;
    if (!sock || !jid || sock !== lastSock) return null;
    const hit = cache.get(jid);
    return hit && Date.now() - hit.at < TTL_MS ? hit.meta : null;
}

async function get(botOrSock, jid) {
    const sock = botOrSock?.sock || botOrSock;
    if (!sock || typeof sock.groupMetadata !== 'function' || !jid) throw new Error('groupMetadata unavailable');
    _attach(sock);

    const hit = cache.get(jid);
    if (hit && Date.now() - hit.at < TTL_MS) return hit.meta;

    let p = inflight.get(jid);
    if (!p) {
        p = Promise.race([
            Promise.resolve().then(() => sock.groupMetadata(jid)),
            new Promise((_, reject) => {
                const t = setTimeout(() => reject(new Error('groupMetadata timed out')), FETCH_TIMEOUT_MS);
                t.unref?.();
            }),
        ]).then((meta) => { _store(jid, meta); return meta; });
        inflight.set(jid, p);
        const done = () => { if (inflight.get(jid) === p) inflight.delete(jid); };
        p.then(done, done);
    }

    try { return await p; }
    catch (err) {
        if (hit) return hit.meta;
        throw err;
    }
}

module.exports = { get, peek, invalidate, clear, TTL_MS };
