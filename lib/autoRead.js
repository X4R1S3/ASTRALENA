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

function autoReadAllows(config, jid) {
    if (!config?.autoRead) return false;
    const mode = String(config.autoReadMode || 'all').toLowerCase();
    const isGroup = String(jid || '').endsWith('@g.us');
    if (mode === 'dm') return !isGroup;
    if (mode === 'group') return isGroup;
    return true;
}
module.exports = { autoReadAllows };
