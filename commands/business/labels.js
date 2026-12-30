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

const { readJson, writeJson } = require('../../lib/business');
const { CAPTION } = require('../../lib/captionEngine');
module.exports = { name: 'labels', aliases: ['bizlabels'], category: 'business',
    reactions: { start: '🤖' }, owner: true, description: 'Manage WhatsApp Business labels', async execute(bot, m, args) { const action = String(args[0] || 'list').toLowerCase(); const db = readJson('labels.json', { definitions: {}, chats: {} }); try { if (action === 'list') { const labels = Object.values(db.definitions); return m.reply(labels.length ? labels.map((v, i) => `${i + 1}. *${v.name || v.id}*\nID: ${v.id}`).join('\n\n') : 'No labels cached. Use labels sync.'); } if (action === 'sync') { if (typeof bot.sock.resyncAppState !== 'function') return m.reply('Label sync API is unavailable.'); await bot.sock.resyncAppState(['critical_block', 'critical_unblock_low', 'regular_high', 'regular_low', 'regular'], true); return m.reply('Labels sync requested.'); } if (!['add', 'remove'].includes(action)) return m.reply(`Usage: ${bot.prefix}labels list|sync|add|remove`); const [chatId, labelId] = args.slice(1); if (!chatId || !labelId) return m.reply(`Usage: ${bot.prefix}labels ${action} <chatJid> <labelId>`); const fn = action === 'add' ? bot.sock.addChatLabel : bot.sock.removeChatLabel; if (typeof fn !== 'function') return m.reply('Label mutation API is unavailable.'); await fn.call(bot.sock, chatId, labelId); db.chats[chatId] = db.chats[chatId] || []; db.chats[chatId] = action === 'add' ? [...new Set([...db.chats[chatId], labelId])] : db.chats[chatId].filter((id) => id !== labelId); writeJson('labels.json', db); return m.reply(`Label ${action}ed.`); } catch (error) { return m.reply(`Labels failed: ${error.message}`); } } };
