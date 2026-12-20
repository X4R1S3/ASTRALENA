/**
 * CJS ↔ ESM bridge for @x4r1s3/baileys (the WhatsApp library used by this project —
 * the same build and version as Scotty_C: @x4r1s3/baileys 1.0.3).
 *
 * @x4r1s3/baileys ships as ESM-only, so `require('@x4r1s3/baileys')` throws
 * ERR_REQUIRE_ESM on Node 21 and below. Rather than convert the whole project to ESM
 * (which would break require.cache hot-reload, the dynamic command loader and
 * __dirname), we load the library ONCE via dynamic import() and copy its exports
 * onto this shared object.
 *
 * IMPORTANT: every consumer does `require('.../lib/baileys')` and gets THIS same
 * object. We mutate it in place (Object.assign) and never reassign module.exports,
 * so once __load() has run, all destructures resolve to the real exports.
 *
 * index.js MUST call `await require('./lib/baileys').__load()` BEFORE requiring
 * app.js (or anything that pulls in Baileys). app.js does the actual booting, so
 * the load order is: index.js → __load() → require('./app.js').
 */
const PKG = '@x4r1s3/baileys';
const shim = {};
let loaded = false;

shim.__load = async () => {
    if (loaded) return shim;

    const ns = await import(PKG).catch(e => {
        throw new Error(`${PKG} is not installed (run: npm i ${PKG}@1.0.3). ${e?.message || e}`);
    });

    // CJS interop: dynamic import of a CommonJS module exposes the real
    // module.exports (containing every helper) as ns.default — copy it first.
    if (ns.default && typeof ns.default === 'object') Object.assign(shim, ns.default);

    // ESM named exports (getContentType, downloadContentFromMessage, proto, …)
    // overlay on top so they win if both forms are present.
    Object.assign(shim, ns);

    // The socket factory is exported in different shapes by different Baileys
    // builds (default / named / nested default). Scotty_C resolves it the same way.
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
