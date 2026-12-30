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

const { exec } = require('child_process');

const RESTART_CODE  = 1;
const SHUTDOWN_CODE = 0;

function cleanup(bot) {
    try { require('./connection').flushPendingCredsSave(); } catch {}
    try { if (bot?._healthServer) bot._healthServer.close(); } catch {}
    try { if (bot?.sock) bot.sock.end(); } catch {}
    try { if (bot?._processLockSessionDir) require('./processLock').releaseProcessLock(bot._processLockSessionDir); } catch {}
}

function _exitSoon(bot, code, beforeExit) {
    setTimeout(() => {
        try { beforeExit?.(); } catch {}
        cleanup(bot);
        setTimeout(() => process.exit(code), 500);
    }, 1500);
}

function restart(bot, opts = {}) {
    if (opts.chat) { try { require('./restartNotice').mark('restart', opts.chat); } catch {} }
    _exitSoon(bot, RESTART_CODE);
}

function shutdown(bot) {
    _exitSoon(bot, SHUTDOWN_CODE, () => {
        if (process.env.pm_id !== undefined) {
            try { exec(`pm2 stop ${process.env.pm_id}`, () => {}); } catch {}
        }
    });
}

module.exports = { restart, shutdown, RESTART_CODE, SHUTDOWN_CODE };
