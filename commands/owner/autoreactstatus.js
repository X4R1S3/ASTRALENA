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

const fs = require('fs-extra');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
  name: 'autoreactstatus',
  aliases: ['statusreact', 'autoreactonstatus', 'autolike', 'statuslike', 'likestatus'],
  category: 'owner',
  ownerOnly: true,
  reactions: { start: '🔒' },
  description: 'Automatically like (react to) WhatsApp statuses',
  async execute(bot, m, args) {
    const action = String(args[0] || 'status').toLowerCase();
    const customEmoji = String(args.slice(1).join(' ') || '').trim();

    bot.config.statusReact = bot.config.statusReact || { enabled: false, emoji: '💚' };
    const debugEnabled = () => bot.config.statusReactDebug !== false;

    if (action === 'status') {
      return m.reply(
        `Auto status like: ${bot.config.statusReact.enabled ? 'ON' : 'OFF'}\n` +
        `Like emoji: ${bot.config.statusReact.emoji || '💚'}\n` +
        `Debug DM report: ${debugEnabled() ? 'ON' : 'OFF'}`
      );
    }

    if (action === 'debug') {
      const sub = String(args[1] || 'status').toLowerCase();
      if (sub === 'status') {
        return m.reply(
          `Status react debug DM: ${debugEnabled() ? 'ON' : 'OFF'}\n` +
          `Setting: statusReactDebug\n` +
          `Toggle: ${bot.prefix}autolike debug on|off`
        );
      }
      if (['on', 'off'].includes(sub)) {
        bot.config.statusReactDebug = sub === 'on';
        fs.writeFileSync('./config.json', JSON.stringify(bot.config, null, 2));
        return m.reply(
          `Status react debug DM: ${bot.config.statusReactDebug ? 'ON' : 'OFF'}\n` +
          `Setting: statusReactDebug`
        );
      }
      return m.reply(`Usage: ${bot.prefix}autolike debug on|off|status`);
    }

    if (action === 'set' || action === 'emoji') {
      if (!customEmoji) {
        return m.reply(`Usage: ${bot.prefix}autolike set <emoji>`);
      }
      bot.config.statusReact.emoji = customEmoji;
      fs.writeFileSync('./config.json', JSON.stringify(bot.config, null, 2));
      return m.reply(`Auto-like emoji updated to ${customEmoji}`);
    }

    if (['on', 'off'].includes(action)) {
      if (customEmoji) bot.config.statusReact.emoji = customEmoji;
      bot.config.statusReact.enabled = action === 'on';
      fs.writeFileSync('./config.json', JSON.stringify(bot.config, null, 2));
      return m.reply(
        `Auto status like: ${bot.config.statusReact.enabled ? 'ON' : 'OFF'}\n` +
        `Like emoji: ${bot.config.statusReact.emoji || '💚'}\n` +
        `Debug DM report: ${debugEnabled() ? 'ON' : 'OFF'}`
      );
    }

    return m.reply(`Usage: ${bot.prefix}autolike on|off|status|set <emoji>|debug on|off`);
  },
};
