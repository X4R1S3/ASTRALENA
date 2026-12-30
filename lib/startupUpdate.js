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

const fs = require('fs');
const chalk = require('chalk');

const firstLine = (msg) => String(msg || '').split('\n')[0].trim();

async function run(config = {}) {
    try {
        const upd = require('../commands/owner/update.js')._helpers;
        const cfg = upd.getCfg({ config });
        const firstDeploy = !fs.existsSync(upd.VERSION_FILE);

        const work = (async () => {
            if (firstDeploy) {
                const r = await upd.applyUpdate(cfg);
                if (r.upToDate) return console.log('🪐 Systems nominal — flying the latest orbit');
                if (!r.ok) return console.log(chalk.red(`💥 Orbit upgrade failed (${r.failed.length} file(s)) — use .update now to retry`));
                console.log('🛸 Orbit upgrade complete');
                (r.commits || []).slice(0, 10).forEach((c, i) => console.log(`${i + 1}. [${c.hash}] ${firstLine(c.msg)}`));
                if (r.needRestart && process.env.pm_id !== undefined) {
                    console.log('.');
                    process.exit(0);
                }
                return;
            }
            const r = await upd.checkUpdates(cfg);
            if (r.upToDate) return console.log('🪐 Systems nominal — flying the latest orbit');
            console.log(chalk.yellow(`📡 New cargo spotted: ${r.totalCommits} new commit(s) — send .update now`));
        })();
        await Promise.race([work, new Promise((resolve) => { const t = setTimeout(resolve, 45000); t.unref?.(); })]);
    } catch (e) {
        console.log(chalk.yellow(`🔭 Radar check skipped: ${e.message}`));
    }
    console.log('.');
}

module.exports = { run };
