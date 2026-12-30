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
const { CAPTION } = require('../../lib/captionEngine');

const {
  captureScreenshot,
  getUserError,
} = require('../../lib/webCapture');

module.exports = {
  name: 'screenshot',
  aliases: ['webshot'],
  category: 'general',
  description: 'Capture a public webpage',
  usage: '.screenshot <website URL>',
  reactions: { start: '🍏' },

  async execute(sock, m, { args, reply }) {
    const url = args.join(' ').trim();
    if (!url) {
      return reply('Usage: .screenshot <URL>\nExample: .screenshot https://example.com');
    }

    let image;
    try {
      image = await captureScreenshot(url);
    } catch (error) {
      console.error(`[screenshot] ${error.code || 'CAPTURE_ERROR'}:`, error.cause || error);
      return reply(getUserError(error, 'screenshot'));
    }

    try {
      await sock.sendMessage(m.chat, {
        image,
      }, { quoted: m });
    } catch (error) {
      console.error('[screenshot] DELIVERY_ERROR:', error);
      return reply('Could not send screenshot.');
    }
  },
};
