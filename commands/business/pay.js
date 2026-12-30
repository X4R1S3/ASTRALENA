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
module.exports = { name: 'pay', aliases: ['requestpay', 'payment'], category: 'business',
    reactions: { start: '👽' }, description: 'Send a WhatsApp payment request', async execute(bot, m, args) { const amount = Number(args[0]); const currency = args[1] || 'NGN'; const note = args.slice(2).join(' ') || 'Payment request'; if (!Number.isFinite(amount) || amount <= 0) return m.reply(`Usage: ${bot.prefix}pay <amount> [currency] [note]`); const jid = m.chat; try { if (typeof bot.sock.sendMessage !== 'function') throw new Error('Messaging API unavailable'); const payment = { amount1000: Math.round(amount * 1000), currency, note }; if (typeof bot.sock.sendPaymentRequest === 'function') await bot.sock.sendPaymentRequest(jid, payment); else await bot.sock.sendMessage(jid, { text: `*Payment request*\nAmount: ${currency} ${amount.toLocaleString()}\nNote: ${note}` }, { quoted: m }); return m.reply('Payment request sent.'); } catch (error) { return m.reply(`Payment failed: ${error.message}`); } } };
