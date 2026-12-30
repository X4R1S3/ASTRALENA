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
const fs = require('fs');
const path = require('path');
const sa = require('../../lib/stickerAudio');
const ct = require('../../lib/chatTheme');
const { box } = require('../../lib/viewOnce');
const { CAPTION } = require('../../lib/captionEngine');

const ASSET_DIR = path.join(__dirname, '../../assets/feature-tests');
const STICKER = path.join(ASSET_DIR, 'test-sticker.webp');
const STICKER_AUDIO = path.join(ASSET_DIR, 'test-sticker-audio.ogg');

module.exports = {
    name: 'teststicker',
    aliases: ['wptest'],
    category: 'owner',
    description: 'Test sticker audio and WhatsApp chat themes',
    usage: '.teststicker | .teststicker ids | .teststicker theme <id> | .teststicker animated <id>',
    ownerOnly: true,

    async execute(bot, m, args) {
        const prefix = args.prefix ?? bot.prefix ?? '.';
        const reply = args.reply || (t => m.reply(t));
        const action = String(args[0] || 'sticker').toLowerCase();

        if (['ids', 'list', 'wallpaperids'].includes(action)) {
            const lines = ct.FAMILY_IDS.map((id, i) => `│ ${i + 1}. ${id}  →  ${ct.familyWireId(id)}`).join('\n');
            return reply(`╭─❍ *WHATSAPP CHAT THEME IDs*\n│\n${lines}\n│\n│ Test one with:\n│ *${prefix}testwallpaper WhatsApp-Green*\n│\n│ These are confirmed theme IDs. Animated wallpaper IDs are a separate private catalog.\n╰────────────────`);
        }

        if (action === 'animated') {
            if (!args[1]) return reply(`Usage: ${prefix}testwallpaper animated <real WhatsApp animated wallpaper ID>`);
            try {
                await ct.sendChatTheme(bot.sock, m.chat, { animatedWallpaper: { id: args[1], dimLevel: 0.25 } });
                return reply(box('TESTSTICKER', `✓ Animated wallpaper payload sent for ID: ${args[1]}`));
            } catch (e) { return reply(box('TESTSTICKER', `✘ Animated wallpaper failed: ${e.message}`)); }
        }

        const themeArg = ['theme', 'testwallpaper'].includes(action) ? args[1] : args[0];
        const selected = ct.findFamily(themeArg);
        if (['theme', 'testwallpaper'].includes(action) || selected) {
            if (!selected) return reply(`Unknown theme ID. Use ${prefix}wallpaperids to list valid IDs.`);
            try {
                await ct.sendChatTheme(bot.sock, m.chat, { chatThemeId: selected });
                return reply(box('TESTSTICKER', `✓ Chat theme payload sent: ${selected} (${ct.familyWireId(selected)})`));
            } catch (e) { return reply(box('TESTSTICKER', `✘ Chat theme failed: ${e.message}`)); }
        }

        if (!fs.existsSync(STICKER) || !fs.existsSync(STICKER_AUDIO)) {
            return reply(box('TESTSTICKER', '✘ Test media assets are missing (assets/feature-tests).'));
        }
        try {
            await sa.sendStickerAudio(bot.sock, m.chat,
                { sticker: await fs.promises.readFile(STICKER), stickerAudio: { url: `data:audio/ogg;base64,${(await fs.promises.readFile(STICKER_AUDIO)).toString('base64')}` } },
                { quoted: m._raw || m });
            return reply(box('TESTSTICKER', '✓ Sticker with embedded audio sent.'));
        } catch (e) {
            return reply(box('TESTSTICKER', `✘ Sticker/audio test failed: ${e.message}`));
        }
    },
};
