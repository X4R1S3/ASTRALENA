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

const fs   = require('fs-extra');
const path = require('path');
const { CAPTION } = require('../../lib/captionEngine');
const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..', '..');


const DB     = path.join(PROJECT_ROOT, 'database/groupEvents.json');
const readDB = () => { try { return JSON.parse(fs.readFileSync(DB, 'utf8')); } catch { return {}; } };
const saveDB = (d) => { fs.ensureDirSync(path.dirname(DB)); fs.writeFileSync(DB, JSON.stringify(d, null, 2)); };

const FIELD = {
    promote:               'promoteEnabled',
    demote:                'demoteEnabled',
    antipromote:            'antipromoteEnabled',
    antidemote:             'antidemoteEnabled',
    antiinvaidpromotion:   'antiInvaidPromotionEnabled',
    antiinvaiddemotion:    'antiInvaidDemotionEnabled',
    invaidpromotion:       'antiInvaidPromotionEnabled',
    invaiddemotion:        'antiInvaidDemotionEnabled',
};

const LABEL = {
    welcomeEnabled:               'Welcome message',
    goodbyeEnabled:                'Goodbye message',
    promoteEnabled:                'Promote announcement',
    demoteEnabled:                 'Demote announcement',
    antipromoteEnabled:            'Anti-Promote',
    antidemoteEnabled:             'Anti-Demote',
    antiInvaidPromotionEnabled:   'Anti-Invaid-Promotion',
    antiInvaidDemotionEnabled:    'Anti-Invaid-Demotion',
};

module.exports = {
    name: 'events',
    aliases: ['event'],
    category: 'admin',
    reactions: { start: '🤖' },
    description:
        'Group events configuration — welcome/goodbye, promote/demote announcements, ' +
        'and anti-promote/anti-demote/anti-invaid-promotion/anti-invaid-demotion.',
    adminOnly: true,
    groupOnly: true,

    async execute(bot, m, args) {
        const jid = m.chat;
        const db  = readDB();
        const cfg = db[jid] || { welcomeEnabled: false, goodbyeEnabled: false };
        const P   = bot.prefix;

        const save = (fields) => {
            db[jid] = Object.assign({}, db[jid] || {}, fields);
            saveDB(db);
        };

        const last = (args[args.length - 1] || '').toLowerCase();
        const state = ['on', 'off', 'status'].includes(last) ? last : null;
        const keyParts = state ? args.slice(0, -1) : args;
        const key = keyParts.join('').toLowerCase().replace(/[^a-z]/g, '');

        if (!args.length || (key === '' && state === 'status')) {
            const line = (field) => {
                const on = field === 'welcomeEnabled'
                    ? (cfg.welcomeEnabled ?? (bot.config.welcome !== false))
                    : field === 'goodbyeEnabled'
                        ? (cfg.goodbyeEnabled ?? (bot.config.goodbye !== false))
                        : !!cfg[field];
                return `${LABEL[field]}: ${on ? '✅ ON' : '❌ OFF'}`;
            };
            return m.reply(
`📋 *Group Events — Status*

${line('welcomeEnabled')}
${line('goodbyeEnabled')}
${line('promoteEnabled')}
${line('demoteEnabled')}
${line('antipromoteEnabled')}
${line('antidemoteEnabled')}
${line('antiInvaidPromotionEnabled')}
${line('antiInvaidDemotionEnabled')}

*Commands:*
${P}events on / off        — welcome, goodbye, promote & demote announcements
${P}events promote on/off
${P}events demote on/off
${P}events antipromote on/off
${P}events antidemote on/off
${P}events antiinvaid-promotion on/off
${P}events antiinvaid-demotion on/off
${P}events status`
            );
        }

        if (key === '' && (state === 'on' || state === 'off')) {
            const enabled = state === 'on';
            save({
                welcomeEnabled: enabled,
                goodbyeEnabled: enabled,
                promoteEnabled: enabled,
                demoteEnabled:  enabled,
            });
            return m.reply(
                `${enabled ? '✅' : '❌'} Events *${enabled ? 'ENABLED' : 'DISABLED'}*: welcome, goodbye, promote & demote announcements.\n` +
                `(anti-promote / anti-demote / anti-invaid-promotion / anti-invaid-demotion are separate — use ${P}events <name> on)`
            );
        }

        const field = FIELD[key];
        if (field && (state === 'on' || state === 'off')) {
            const enabled = state === 'on';
            save({ [field]: enabled });
            return m.reply(`${enabled ? '✅' : '❌'} ${LABEL[field]} *${enabled ? 'ENABLED' : 'DISABLED'}* for this group.`);
        }

        if (field && state === 'status') {
            return m.reply(`${LABEL[field]}: ${cfg[field] ? '✅ ON' : '❌ OFF'}`);
        }

        return m.reply(
            `Unknown option. Try:\n${P}events status\n${P}events on / off\n` +
            `${P}events promote on/off\n${P}events demote on/off\n` +
            `${P}events antipromote on/off\n${P}events antidemote on/off\n` +
            `${P}events antiinvaid-promotion on/off\n${P}events antiinvaid-demotion on/off`
        );
    }
};
                             
