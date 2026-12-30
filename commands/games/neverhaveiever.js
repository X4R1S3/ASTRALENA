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
const STATEMENTS = [
  'Skipped school or work.',
  'Eaten an entire pizza alone.',
  'Slept through an alarm.',
  'Sung karaoke in public.',
  'Fallen asleep in a movie theater.',
  'Stayed up all night gaming.',
  "Forgot someone's birthday.",
  'Laughed until I cried.',
  'Tried to cook and failed badly.',
  'Said "I love you" first.',
  'Won a contest or competition.',
  'Lost my phone and found it.',
  'Ate something expired.',
  'Cried watching a movie.',
  'Danced in the rain.',
  'Made a viral video.',
];

module.exports = {
  name: 'neverhaveiever',
  aliases: ['nhie', 'never'],
  description: 'Play Never Have I Ever',
  category: 'Games',
  usage: 'nhie',
  reactions: { start: '🦘', success: '👍' },

  async execute(sock, m, { reply }) {
    const statement = STATEMENTS[Math.floor(Math.random() * STATEMENTS.length)];
    await reply(
      ` *NEVER HAVE I EVER*\n\n` +
        ` 🙈 Never have I ever... ${statement}\n\n` +
        ` ✅ If you have: React 👍\n` +
        ` ❌ If you have not: React 👎\n` +
        ``,
    );
  },
};
