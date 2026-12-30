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

const { STYLES, renderGfx } = require('./gfxStyles');
const { guard, cleanText, sendImage } = require('./imageKit');

const HINT = {
    two: '<small text>;<big text>',
    three: '<top text>;<big text>;<bottom text>',
    one: '<text>',
};
const EXAMPLE = {
    two: 'I Am;Astralena',
    three: 'I Am;ASTRALENA AI;Developer',
    one: 'ASTRALENA AI',
};

function makeGfxCommand({ n, name, aliases = [] }) {
    const style = STYLES[n];
    if (!style) throw new Error(`Unknown gfx style ${n}`);

    return {
        name,
        aliases,
        category: 'image',
        reactions: { start: '⏳' },
        description: `Create a "${style.label}" gfx logo.`,
        usage: `.${name} ${HINT[style.mode]}`,

        async execute(bot, m, args) {
            const prefix = bot.prefix || '.';
            const usage = `*${style.label}*\nUsage: ${prefix}${name} ${HINT[style.mode]}\nExample: ${prefix}${name} ${EXAMPLE[style.mode]}`;

            return guard(m, async () => {
                const text = args.join(' ').trim();
                if (!text) return m.reply(usage);

                let parts;
                if (style.mode === 'one') {
                    parts = [cleanText(text.replace(/;/g, ' '), 26)];
                } else {
                    const pieces = text.split(';').map(p => cleanText(p, style.mode === 'three' ? 24 : 26)).filter(Boolean);
                    if (style.mode === 'two') {
                        if (!pieces.length) return m.reply(usage);
                        parts = pieces.length === 1 ? ['', pieces[0]] : [pieces[0], pieces[1]];
                    } else {
                        if (pieces.length < 3) return m.reply(`Please give three texts separated by semicolons.\n\n${usage}`);
                        parts = pieces.slice(0, 3);
                    }
                }

                await sendImage(bot, m, renderGfx(n, parts), { mimetype: 'image/png' });
            });
        },
    };
}

module.exports = { makeGfxCommand };
              
