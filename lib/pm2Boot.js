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

const { spawn, spawnSync } = require('child_process');
const util = require('util');

const APP = 'ASTRALENA-V3';
const PREFIX = `0|${APP}  | `;

const underPm2 = (env = process.env) => env.pm_id !== undefined;
const onPanel = (env = process.env) =>
    !!(env.PTERODACTYL || env.PANEL || env.P_SERVER_UUID || env.P_SERVER_MEMORY || env.P_SERVER_PORT);

function shouldRelaunch(env = process.env) {
    return onPanel(env) && !underPm2(env) && env.ASTRALENA_NO_PM2 !== '1' && env.ASTRALENA_PM2_TRIED !== '1';
}

function installPrefix(env = process.env, con = console) {
    if (underPm2(env) || env.ASTRALENA_NO_PREFIX === '1') return false;
    for (const method of ['log', 'info', 'warn', 'error', 'debug']) {
        const original = con[method].bind(con);
        con[method] = (...args) => {
            let text;
            try { text = util.format(...args); } catch { text = String(args[0]); }
            original(text.split('\n').map((line) => PREFIX + line).join('\n'));
        };
    }
    return true;
}

function relaunch(entry, { npx = process.platform === 'win32' ? 'npx.cmd' : 'npx', env = process.env } = {}) {
    const childEnv = { ...env, FORCE_COLOR: '1', ASTRALENA_PM2_TRIED: '1' };
    const started = Date.now();
    let fellBack = false;

    const plainBoot = () => {
        if (fellBack) return;
        fellBack = true;
        const plain = spawn(process.execPath, [entry], { stdio: 'inherit', env: { ...env, ASTRALENA_NO_PM2: '1' } });
        plain.on('exit', (code) => process.exit(code ?? 0));
        for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { try { plain.kill(sig); } catch {   } });
    };

    try { spawnSync(npx, ['-y', 'pm2', 'delete', APP], { stdio: 'ignore', env: childEnv, timeout: 60000 }); } catch {   }

    let child;
    try {
        child = spawn(npx, ['-y', 'pm2', 'start', entry, '--attach', '--name', APP, '--', '--color'], { stdio: 'inherit', env: childEnv });
    } catch { return plainBoot(); }

    child.on('error', plainBoot);
    child.on('exit', (code, signal) => {
        if (code !== 0 && !signal && Date.now() - started < 20000) return plainBoot();
        process.exit(code ?? 0);
    });
    for (const sig of ['SIGINT', 'SIGTERM']) {
        process.on(sig, () => {
            try { child.kill(sig); } catch {   }
            setTimeout(() => process.exit(0), 3000).unref?.();
        });
    }
}

module.exports = { APP, PREFIX, underPm2, onPanel, shouldRelaunch, installPrefix, relaunch };
                       
