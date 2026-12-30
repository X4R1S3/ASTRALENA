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

const { getTarget } = require('../../lib/getTarget');
const muteStore = require('../../lib/muteStore');
const { cancel } = require('../../lib/mute-core');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
  name: 'unmutestickeruser',
  aliases: ['unsticker-mute', 'stickeronlyunmute'],
  category: 'admin',
  reactions: { start: '🐱' },
  description: 'Allow a member to send stickers again.',
  adminOnly: true,
  groupOnly: true,

  async execute(bot, m) {
    const target = getTarget(m);
    if (!target) {
      return m.reply(`Reply to a message or tag a user.\n${bot.prefix}unmutestickeruser @user`);
    }

    const key = muteStore._keyOf(target);
    const existing = muteStore.getMute(target);
    if (!existing?.stickersOnly) {
      return m.reply(`@${key.split('@')[0]} does not have a sticker-only mute.`, {
        mentions: [target],
      });
    }

    muteStore.clearMute(target);
    cancel({ type: 'unmuteStickerUser', chat: m.chat, target: key });
    cancel({ type: 'muteStickerUser', chat: m.chat, target: key });

    return bot.sendMessage(m.chat, {
      text: `@${key.split('@')[0]} can send stickers again.`,
      mentions: [target],
    });
  },
};
