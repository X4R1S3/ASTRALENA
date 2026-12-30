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
const ct = require('../../lib/chatTheme');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'themeprobe',
    aliases: ['themecheck'],
    category: 'owner',
    description: 'Show how this build sends chat themes (diagnostic)',
    ownerOnly: true,

    async execute(bot, m, args) {
        const reply = args.reply || (t => m.reply(t));
        try {
            const r = await ct.themeRoute(bot.sock);
            const lines = [
                'Chat theme diagnostic',
                `Library: ${r.library} ${r.version}`,
                `Route used: ${r.route}`,
                `Native { chatTheme } support: ${r.native ? 'yes' : 'no'}`,
                `relayMessage available: ${r.hasRelay ? 'yes' : 'no'}`,
                `Library knows ChatThemeSetting: ${r.protoOk ? 'yes' : 'no'}`,
                `Message encoder available: ${r.hasEncode ? 'yes' : 'no'}`,
                `Doodle colour fields in proto: ${r.solidDoodleFields ? 'yes' : 'no'}`,
                `ChatThemeSetting fields: ${r.themeFields.join(', ') || 'none (hand-encoded)'}`,
                `Solid colour fields: ${r.solidFields.join(', ') || 'none (hand-encoded)'}`,
            ];
            const cmp = await ct.probeEncodedComparison();
            if (cmp.proto || cmp.native) {
                lines.push('', 'Dry-run yellow (encoded bytes decoded back):');
                if (cmp.proto) lines.push(`proto: ${JSON.stringify(cmp.proto)}`);
                if (cmp.native) lines.push(`native: ${JSON.stringify(cmp.native)}`);
            }
            const last = ct.getLastThemeDiag();
            lines.push('', 'Last actual send:', ct.formatThemeDiag(last));
            return reply(lines.join('\n'));
        } catch (e) {
            return reply(`✘ Probe failed: ${e.message}`);
        }
    },
};
