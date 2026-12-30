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

const { loadDB, saveDB, getUser } = require('../../lib/economyEngine');
const { CAPTION } = require('../../lib/captionEngine');

const VALID_KEYS = ['name', 'knownas', 'occupation', 'experience'];

const HELP =
`📝 *SETPROFILE USAGE*

Set your profile fields one at a time:

  *.setprofile name=YourName*
  *.setprofile knownas=The Legend*
  *.setprofile occupation=Software Developer*
  *.setprofile experience=3 years*

All 4 fields are optional — set what you want.
View your card with *.profile*`;

module.exports = {
    name: 'setprofile',
    aliases: ['editprofile', 'myprofile'],
    category: 'economy',
    reactions: { start: '🔥' },
    description: 'Set your profile name, known as, occupation and experience',

    async execute(bot, m, args) {
        const raw = args.join(' ').trim();

        if (!raw || !raw.includes('=')) return await m.reply(HELP);

        const eqIdx = raw.indexOf('=');
        const key   = raw.slice(0, eqIdx).trim().toLowerCase().replace(/\s+/g, '');
        const value = raw.slice(eqIdx + 1).trim();

        if (!VALID_KEYS.includes(key)) {
            return await m.reply(`❌ Unknown field: *${key}*\n\nValid fields: *name*, *knownas*, *occupation*, *experience*`);
        }
        if (!value) return await m.reply(`❌ Value cannot be empty.`);
        if (value.length > 60) return await m.reply(`❌ Value too long. Max 60 characters.`);

        const db   = loadDB();
        const user = getUser(db, m.sender);

        if (!user.profileCard) {
            user.profileCard = {};
        }

        if (!user.profileCard.id) {
            const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
            user.profileCard.id = 'CX-' + Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
        }

        user.profileCard[key] = value;
        saveDB(db);

        const fieldLabels = { name: 'Name', knownas: 'Known As', occupation: 'Occupation', experience: 'Experience' };
        await m.reply(`✅ *Profile updated!*\n${fieldLabels[key]}: *${value}*\n\nView your full card with *.profile*`);
    }
};
