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

const PKG = '@x4r1s3/baileys';
const shim = {};
let loaded = false;

shim.__load = async () => {
    if (loaded) return shim;

    const ns = await import(PKG).catch(e => {
        throw new Error(`${PKG} is not installed (run: npm i ${PKG}@1.0.7). ${e?.message || e}`);
    });

    if (ns.default && typeof ns.default === 'object') Object.assign(shim, ns.default);

    Object.assign(shim, ns);

    shim.makeWASocket =
        (typeof ns.default === 'function' && ns.default) ||
        (typeof ns.makeWASocket === 'function' && ns.makeWASocket) ||
        (typeof ns.default?.makeWASocket === 'function' && ns.default.makeWASocket) ||
        (typeof ns.default?.default === 'function' && ns.default.default) ||
        shim.makeWASocket;
    if (typeof shim.makeWASocket !== 'function') {
        throw new Error(`${PKG} did not export a socket factory. Exports found: ${Object.keys(ns).slice(0, 25).join(', ')}`);
    }
    if (!shim.default) shim.default = ns.default;

    try { shim.__version = require(`${PKG}/package.json`).version; } catch { shim.__version = 'unknown'; }
    shim.__libName = PKG;
    loaded = true;
    return shim;
};

module.exports = shim;
