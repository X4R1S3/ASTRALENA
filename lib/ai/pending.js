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

const store = new Map();
const TTL_MS = 5 * 60 * 1000;

const set = (key, value) => store.set(key, { ...value, expires: Date.now() + TTL_MS });
function get(key) {
    const v = store.get(key);
    if (!v) return null;
    if (Date.now() > v.expires) { store.delete(key); return null; }
    return v;
}
const clear = (key) => store.delete(key);

const _t = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of store) if (now > v.expires) store.delete(k);
}, TTL_MS);
_t.unref?.();

module.exports = { set, get, clear };
