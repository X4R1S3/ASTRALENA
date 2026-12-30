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
const { setPin } = require('../../lib/economyPin');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
  name: 'setpin',
  aliases: ['economypin', 'changepin'],
  category: 'economy',
    reactions: { start: '✨' },
  description: 'Set or change your economy PIN.',
  async execute(bot, m, args) {
    const db = loadDB();
    const user = getUser(db, m.sender);
    if (!setPin(user, args[0])) {
      return m.reply(`Usage: ${bot.prefix}setpin <4-8 digits>`);
    }
    saveDB(db);
    return m.reply('Economy PIN saved. You will need it for pay, deposit, and withdraw.');
  },
};
