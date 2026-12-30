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
    name: 'settheme',
    aliases: ['setchattheme', 'themeset'],
    category: 'tools',
    description: 'Set a chat theme or solid colour (Vortex style) in a chat, group or a user\'s DM',
    usage: '.settheme <number|name|color|#hex> [dark-color] [nodoodle] | clear | list',
    ownerOnly: true,
    reactions: { start: '🎨' },

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const reply = args.reply || ((t, o) => m.reply(t, o));
        try {
            let words = [...args];
            let target = m.chat, forUser = null;
            const explicit = await ct.resolveChatTarget(bot.sock, m, words);
            if (explicit.remote) { target = explicit.target; words = explicit.args; }
            else {
                const user = ct.pointedUser(m, [bot.sock?.user?.id, bot.sock?.user?.lid]);
                const rest = words.filter(w => !/^@\d{5,}$/.test(String(w)));
                if (user && (rest.length || words.length)) {
                    const pn = await ct.toPhoneJid(bot.sock, user);
                    if (!pn) return reply("I could not find that user's real number yet, so no theme was set. Tag them again after they send a message here, or use their number, like .settheme 2347... pink");
                    target = pn; forUser = pn; words = rest;
                }
            }
            const forText = forUser ? ` for @${forUser.split('@')[0]}` : '';
            const say = text => reply(text, forUser ? { mentions: [forUser] } : {});

            const first = String(words[0] || '').toLowerCase();
            if (!first || first === 'list' || first === 'help') {
                const themes = ct.CHAT_THEMES.map((t, i) => `${i + 1}. ${t}`).join('\n');
                const colors = Object.keys(ct.VORTEX_COLORS).filter(c => c !== 'gray').join(', ');
                return reply(`Chat themes:\n${themes}\n\nPick by number: ${prefix}settheme 2\nOr by name: ${prefix}settheme emerald\nSolid color: ${prefix}settheme pink\nAny hex: ${prefix}settheme #ff69b4\nLight + dark: ${prefix}settheme blue navy\nFlat (no doodle): ${prefix}settheme blue nodoodle\nColors: ${colors}\nMore colors: ${ct.listBubblePresets().join(', ')}\nRemove: ${prefix}settheme clear\nFor a user: ${prefix}settheme @user pink (or reply to them with ${prefix}settheme pink)`);
            }

            if (await ct.groupEditBlocked(bot.sock, target)) return reply(ct.GROUP_BLOCK_MESSAGE);

            if (['clear', 'reset', 'default'].includes(first)) {
                await ct.clearChatTheme(bot.sock, target);
                return say(`Chat theme cleared${forText}.`);
            }
            if (first === 'scheme' || first === 'colorscheme') {
                if (!words[1]) return reply('Give a scheme id, like .settheme scheme Emerald@Minimal');
                await ct.setChatTheme(bot.sock, target, words[1]);
                return say(`Theme set to ${words[1]}${forText}`);
            }

            const colorWords = ['color', 'colour', 'solid'].includes(first) ? words.slice(1) : words;
            const spec = ct.parseSolidSpec(colorWords, { vortexFirst: true });
            const isVortexColor = ct.colorToArgb(colorWords[0]) !== null;
            if (spec?.error) return reply('That dark color is not valid. Use a color name or hex, like .settheme blue navy');
            if (spec && isVortexColor) {
                await ct.setChatThemeColor(bot.sock, target, spec.solidColor);
                return say(`Theme color set${forText}${spec.solidColor.isDoodleEnabled === false ? ' (flat, no doodle)' : ''}.`);
            }
            if (['color', 'colour', 'solid'].includes(first)) {
                return reply('Give a color name or hex, like .settheme pink or .settheme #ff69b4');
            }

            const byNumber = /^\d+$/.test(words[0] || '') ? ct.CHAT_THEMES[Number(words[0]) - 1] : null;
            const theme = byNumber || ct.matchName(ct.CHAT_THEMES, words.join(' '));
            if (theme) {
                await ct.setChatTheme(bot.sock, target, theme);
                return say(`Theme set to ${theme}${forText}`);
            }
            if (spec) {
                await ct.setChatThemeColor(bot.sock, target, spec.solidColor);
                return say(`Theme color set${forText}${spec.solidColor.isDoodleEnabled === false ? ' (flat, no doodle)' : ''}.`);
            }
            return reply(`Unknown theme. Use ${prefix}settheme list to see them.`);
        } catch (e) {
            console.error('[SetTheme] failed:', e?.stack || e?.message || e);
            return (args.reply || ((t) => m.reply(t)))(e?.message?.startsWith('Only the owner') ? e.message : 'Failed to set the theme. Try again.');
        }
    },
};
