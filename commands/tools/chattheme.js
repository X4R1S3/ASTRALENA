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
    name: 'chattheme',
    aliases: ['solidtheme', 'doodletheme'],
    category: 'tools',
    description: 'Apply a solid-colour chat theme with doodles enabled',
    usage: '.chattheme [jid/lid/group-link] <preset|colour|#hex|list> [dark-colour] [--dark|--light] [nodoodle] [light=#... dark=#...]',
    reactions: { start: '🎨' },

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const reply = args.reply || (t => m.reply(t));
        try {
            const r = await ct.resolveAllowedTarget(bot, m, [...args]);
            if (r.args.length === 1 && /^list$/i.test(r.args[0])) {
                return reply(`Available solid-colour themes:\n${ct.listBubblePresets().join(', ')}\n\nMore colours: ${Object.keys(ct.VORTEX_COLORS).filter(c => c !== 'gray').join(', ')} or any #hex\nLight + dark: ${prefix}chattheme blue navy\nDoodles are on by default; add nodoodle for a flat colour.`);
            }
            const requested = r.args.join(' ').trim() || 'default';
            const spec = ct.parseSolidSpec(r.args.length ? r.args : ['default'], { vortexFirst: false });
            if (spec?.error) return reply(`That dark colour is not valid. Use a colour name or hex, like ${prefix}chattheme blue navy`);
            if (!spec) return reply(`Unknown solid-colour theme. Choose: ${ct.listBubblePresets().join(', ')}, a colour name, or a #hex, or use ${prefix}chattheme list.`);
            const solidColor = spec.solidColor;
            const flat = r.args.some(a => /^(nodoodle|no-doodle|plain|flat)$/i.test(String(a)));
            solidColor.isDoodleEnabled = !flat;
            if (await ct.groupEditBlocked(bot.sock, r.target)) return reply(ct.GROUP_BLOCK_MESSAGE);
            const res = await ct.sendChatTheme(bot.sock, r.target, ct.bubblePayload(solidColor).chatTheme);
            const summary = `Solid chat theme applied: ${requested.toLowerCase()} (${flat ? 'flat, no doodle' : 'doodles enabled'})${r.remote ? ` for ${r.target}` : ''}.`;
            return reply(res?.diag ? `${summary}\n\n${ct.formatThemeDiag(res.diag)}` : summary);
        } catch (e) {
            console.error('[chattheme]', e);
            return reply(`✘ Solid chat theme update failed: ${e.message}`);
        }
    },
};
