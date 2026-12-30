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

const autoVV = require('../../lib/autoVV');
const { note } = require('../../lib/viewOnce');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'autovv',
    aliases: ['autoviewonce'],
    category: 'owner',
    reactions: { start: '👁️' },
    description: 'Auto-unlock every view-once message to your DM (or the same chat)',
    ownerOnly: true,

    async execute(bot, m, args) {
        const p = args.prefix ?? bot.prefix;
        const sub = (args[0] || 'status').toLowerCase();
        const arg = (args[1] || '').toLowerCase();

        if (sub === '-gc') {
            if (!['dm', 'chat', 'off'].includes(arg)) return m.reply(`_⚉ Use ${p}autovv -gc dm / chat / off_`);
            autoVV.setGroups(arg);
            return m.reply({
                dm: '`AutoVV: all group view-once media goes to your DM`',
                chat: '`AutoVV: group view-once media is re-sent in the same group`',
                off: '`AutoVV: disabled for all groups`',
            }[arg]);
        }

        if (sub === 'mode') {
            if (!['dm', 'chat'].includes(arg)) return m.reply(`_⚉ Use ${p}autovv mode dm or ${p}autovv mode chat_`);
            autoVV.setMode(arg);
            return m.reply(arg === 'dm'
                ? '`—͟͟͞͞👁️ AutoVV → sent to your DM`'
                : '`—͟͟͞͞👁️ AutoVV → sent back to the same chat`');
        }

        const allAction = sub === 'all' ? arg : (arg === 'all' ? sub : null);
        if (allAction === 'on' || allAction === 'off') {
            autoVV.setAll(allAction === 'on');
            return m.reply(allAction === 'on'
                ? '`—͟͟͞͞👁️ AutoVV ENABLED for all PMs and groups`'
                : '`⟁⃝✘ AutoVV DISABLED for all PMs and groups`');
        }

        if (sub === 'on' || sub === 'off') {
            autoVV.setChat(m.chat, sub === 'on');
            return m.reply(sub === 'on'
                ? '`—͟͟͞͞👁️ AutoVV ENABLED in this chat`'
                : '`⟁⃝✘ AutoVV DISABLED in this chat`');
        }

        if (sub === 'status' || (sub === 'all' && arg === 'status')) {
            return m.reply(note('AUTOVV 👁️',
                `This chat : *${autoVV.isEnabled(m.chat) ? 'ON' : 'OFF'}*`,
                `All chats : *${autoVV.getAll() ? 'ON' : 'OFF'}*`,
                `Send to   : *${autoVV.getMode().toUpperCase()}*`,
                '',
                'Commands:',
                `${p}autovv on / off  (this chat)`,
                `${p}autovv on all / off all`,
                `${p}autovv mode dm / chat`,
                `${p}autovv -gc dm / chat / off`,
                '',
                `All groups : *${(autoVV.getGroupMode() || 'per chat').toUpperCase()}*`));
        }

        return m.reply(`_⚉ Unknown. Use ${p}autovv on/off, ${p}autovv on all, ${p}autovv mode dm/chat_`);
    }
};
