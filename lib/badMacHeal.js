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

const path = require('path');

let chalk = null;
try { chalk = require('chalk'); } catch {}
const note = (msg) => console.log(chalk ? chalk.magenta(msg) : msg);

const DEFAULTS = {
    threshold: 2,
    windowMs: 60 * 1000,
    healDelayMs: 2000,
    perAddressCooldownMs: 10 * 60 * 1000,
    maxPerHour: 10,
};

const ADDR_RE = /at async ([0-9A-Za-z_.-]+\.\d+) \[as awaitable\]/;

function init(bot, opts = {}) {
    if (!bot || bot._badMacHealInstalled) return;
    bot._badMacHealInstalled = true;
    const cfg = { ...DEFAULTS, ...opts };

    const hits = new Map();
    const lastHeal = new Map();
    const healLog = [];
    const scheduled = new Set();

    async function deleteSession(address) {
        const keys = bot.sock?.authState?.keys;
        if (keys?.set) {
            await keys.set({ session: { [address]: null } });
            return 'store';
        }
        const fs = require('fs');
        const root = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');
        const file = path.join(root, 'session', `session-${address}.json`);
        if (fs.existsSync(file)) { fs.unlinkSync(file); return 'file'; }
        return null;
    }

    async function heal(address) {
        scheduled.delete(address);
        const now = Date.now();
        while (healLog.length && now - healLog[0] > 60 * 60 * 1000) healLog.shift();
        if (healLog.length >= cfg.maxPerHour) return;
        if (now - (lastHeal.get(address) || 0) < cfg.perAddressCooldownMs) return;

        try {
            const how = await deleteSession(address);
            if (!how) return;
            lastHeal.set(address, now);
            healLog.push(now);
            hits.delete(address);
            note(`[bad-mac-heal] reset the broken session with ${address} — it will be re-established on their next message`);
        } catch (err) {
            console.log(`[bad-mac-heal] couldn't reset ${address}: ${err.message}`);
        }
    }

    function onLog(args) {
        const text = args.map(a => (typeof a === 'string' ? a : (a?.stack || a?.message || ''))).join(' ');
        if (!/bad mac/i.test(text) || !/session_cipher/i.test(text)) return;
        const m = text.match(ADDR_RE);
        if (!m) return;
        const address = m[1];

        const now = Date.now();
        const list = (hits.get(address) || []).filter(t => now - t <= cfg.windowMs);
        list.push(now);
        hits.set(address, list);

        if (list.length >= cfg.threshold && !scheduled.has(address)) {
            scheduled.add(address);
            const t = setTimeout(() => heal(address), cfg.healDelayMs);
            t.unref?.();
        }
    }

    for (const level of ['error', 'warn', 'log', 'info']) {
        const orig = console[level].bind(console);
        console[level] = (...args) => {
            orig(...args);
            try { onLog(args); } catch {}
        };
    }
}

module.exports = { init, ADDR_RE };
          
