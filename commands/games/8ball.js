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
const ANSWERS = [
  'Yes, definitely!',
  'It is certain.',
  'Without a doubt.',
  'Yes, absolutely.',
  'You may rely on it.',
  'As I see it, yes.',
  'Most likely.',
  'Outlook good.',
  'Signs point to yes.',
  'Reply hazy, try again.',
  'Ask again later.',
  'Better not tell you now.',
  'Cannot predict now.',
  'Concentrate and ask again.',
  "Don't count on it.",
  'My reply is no.',
  'My sources say no.',
  'Very doubtful.',
];

module.exports = {
  name: '8ball',
  aliases: ['magic8', 'fortune'],
  description: 'Ask the Magic 8-Ball a question',
  category: 'Games',
  usage: '8ball <question>',
  reactions: { start: '🦒', success: '🎭' },

  async execute(sock, m, { args, reply, prefix }) {
    const question = args.join(' ').trim();

    if (!question) {
      return reply(
        ` *MAGIC 8-BALL*\n\n` +
          ` ⚉ Usage: ${prefix}8ball <question>\n\n` +
          ` Example: ${prefix}8ball Will I be rich?\n` +
          ``,
      );
    }

    const answer = ANSWERS[Math.floor(Math.random() * ANSWERS.length)];

    await reply(
      ` *MAGIC 8-BALL*\n\n` +
        ` ❓ Question: ${question}\n\n` +
        ` 🔮 Answer: *${answer}*\n` +
        ``,
    );
  },
};
