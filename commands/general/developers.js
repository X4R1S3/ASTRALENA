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

const { CAPTION } = require('../../lib/captionEngine');
const DEVELOPERS = [
    { name: 'X91952 (Lead Developer)', number: '2349035671349' },
    { name: 'blazedev',         number: '2348153077566' },
];

function vcard(name, number, org) {
    return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${name}`,
        `ORG:${org};`,
        `TEL;type=CELL;type=VOICE;waid=${number}:+${number}`,
        'END:VCARD',
    ].join('\n');
}

module.exports = {
    name: 'developers',
    aliases: ['devs', 'developer', 'dev'],
    category: 'general',
    description: 'Contact the ASTRALENA AI developers (vCards)',
    usage: '.developers',
    reactions: { start: '🐿️' },

    async execute(bot, m) {
        const org = bot.config?.botName || 'ASTRALENA AI';
        await bot.sock.sendMessage(m.chat, {
            contacts: {
                displayName: 'ASTRALENA AI Developers',
                contacts: DEVELOPERS.map((d) => ({ displayName: d.name, vcard: vcard(d.name, d.number, org) })),
            },
        }, { quoted: { key: m.key, message: m.message } });
    },
};
