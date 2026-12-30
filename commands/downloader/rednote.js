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

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = makePlatformCommand({
    platform: 'rednote',
    name: 'rednote',
    aliases: ['xhs', 'xiaohongshu', 'rednotedl'],
    description: 'Download a RedNote (Xiaohongshu) video or photo post.',
});

module.exports.reactions = { start: '🐞' };
