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
module.exports = {
  name: 'jok',
  aliases: ['funjoke', 'randomjoke'],
  description: 'Fetch a random programming joke',
  category: 'Fun',
    reactions: { start: '🐓' },
  usage: 'jok',

  async execute(sock, m, { reply }) {
    try {
      const response = await fetch(
        'https://v2.jokeapi.dev/joke/Programming?type=single&safe-mode',
      );
      const data = await response.json();
      if (!data?.joke) return reply('❔ Could not fetch a programming joke.');
      return reply(`⚉ Here is a random programming joke:\n\n${data.joke}`);
    } catch (error) {
      console.error('[jok]', error.message);
      return reply('✘ Failed to fetch a programming joke. Try again later.');
    }
  },
};
