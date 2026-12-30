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

const _pm2Boot = require('./lib/pm2Boot');
if (_pm2Boot.shouldRelaunch() && !require('./lib/loginPrompt').loginPending()) {
    _pm2Boot.relaunch(__filename);
    return;
}
_pm2Boot.installPrefix();

(function _installConsoleFilter() {
    if (process.env.ASTRALENA_DEBUG === '1') return;
    const ANSI = /\u001b\[[0-9;]*m/g;
    const SHOW = [
        /^🌌 Mission control online/, /^🚀 Igniting ASTRALENA engines/,
        /^🛸 Orbit upgrade complete/, /^\d+\. \[[0-9a-f]+\]/, /^🪐 Systems nominal/,
        /^📡 New cargo spotted/, /^💥 Orbit upgrade failed/, /^🔭 Radar check skipped/, /^\.$/,
        /Session ID changed or missing local creds/, /Credentials fetched and cached successfully/,
        /Session ID unchanged, using local credentials/, /^\W*Using local credentials/,
        /^📡 Locked on WA v/, /^🛸 Docking with WhatsApp\.\.\./, /^✨ Docking complete/,
        /^📦 Loading the cargo bay/, /^🌠 Cosmic variables reloaded/, /^🔧 Strapped in \d+ commands/,
        /^\[web-capture\]/,
        /^🌍 Touchdown! Deployed on pterodactyl \(panel\)/,
        /^\d+ commands failed to load/i,
        /^No saved credentials found/i, /^1 session id/i, /^2 phone number/i,
        /^Enter your (session id|phone number)/i, /^Using phone number from your settings/i,
        /^\(No keyboard\?/i, /^This panel is not passing console typing/i, /^Open login\.txt in the file manager/i,
        /Downloading session '/i, /No session files found/i, /Raw server response/i,
        /returned no usable files/i, /Restored \d+ session file/i,
        /Session server didn't respond/i, /Failed to fetch session/i,
        /Session ID saved/i, /Could not save session ID/i,
        /^session id could not be verified/i, /Invalid phone number/i,
        /^Your pairing code is/i, /^Enter it on your phone to link/i,
        /^Pairing code (request )?failed/i,
        /^WhatsApp logged out; clearing/i, /^Could not clear session dir/i,
        /^\[DEBUG-(CONN|VV)\]/,
    ];
    const FATAL = [/^❌/, /^\s+- /, /^Edit config\.json/, /^Boot attempt/, /^Fatal:/];
    const SESSION = /(prekey bundle|closing (open )?session|removing old closed session|opening session|migrating session|session already (open|closed))/i;
    for (const method of ['log', 'info', 'warn', 'error', 'debug']) {
        const original = console[method].bind(console);
        console[method] = (...args) => {
            try {
                const text = args.map((a) => (typeof a === 'string' ? a : '')).join(' ').replace(ANSI, '').trim();
                if (SESSION.test(text) || SHOW.some((r) => r.test(text)) || FATAL.some((r) => r.test(text))) {
                    return original(...args);
                }
            } catch {}
        };
    }
})();

console.log('🌌 Mission control online — crew mode');
console.log('\u001b[34m🚀 Igniting ASTRALENA engines..\u001b[0m');

require('./utils/tempManager').initializeTempSystem();

(async () => {
    const MAX_ATTEMPTS = 3;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
            await require('./lib/baileys').__load();
            require('./app.js');
            return;
        } catch (err) {
            console.error(`Boot attempt ${attempt}/${MAX_ATTEMPTS} failed:`, err?.message || err);
            if (attempt === MAX_ATTEMPTS) {
                console.error('Fatal: failed to load Baileys / boot after retries. The process will stay alive; fix the underlying issue and restart.');
                return;
            }
            await new Promise((r) => setTimeout(r, 3000 * attempt));
        }
    }
})();
