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
const LOCAL_ADVICE = [
  'Take breaks. Your brain needs rest to function well.',
  'Progress, not perfection, is the goal.',
  'The best investment you can make is in yourself.',
  'Respond, do not react. There is a difference.',
  'Stop waiting for the perfect moment. Take the moment and make it perfect.',
];

module.exports = {
  name: 'advice',
  aliases: ['tip'],
  description: 'Get a random piece of advice',
  category: 'Fun',
  usage: 'advice',
  reactions: { start: '🐍', success: '✨', error: '❔' },

  async execute(sock, m, { reply }) {
    let text;
    try {
      const response = await fetch('https://api.adviceslip.com/advice');
      const data = response.ok ? await response.json() : null;
      text = data?.slip?.advice;
    } catch {}

    text ??= LOCAL_ADVICE[Math.floor(Math.random() * LOCAL_ADVICE.length)];
    await reply(`*ADVICE*\n\n“${text}”`);
  },
};
