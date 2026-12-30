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

const engine = require('../../lib/ai/engine');
const media = require('../../lib/ai/media');
const { getContentType } = require('../../lib/baileys');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'transcribe',
    aliases: ['voicetotext', 'vtt', 'speech'],
    category: 'group',
    reactions: { start: '🏐' },
    description: 'Transcribe a replied-to voice message, audio or video (Groq Whisper)',
    usage: '.transcribe (reply to a voice note / audio / video)',

    async execute(bot, message) {
        const quotedMsg = (message?.msg?.contextInfo || message?.message?.extendedTextMessage?.contextInfo || {}).quotedMessage;
        if (!quotedMsg) return message.reply('Reply to a voice message, audio or video with .transcribe');

        const type = getContentType(quotedMsg);
        const content = quotedMsg[type];
        if (!['audioMessage', 'videoMessage'].includes(type)) {
            return message.reply('Please reply to a voice message, audio file or video.');
        }
        if (!engine.getKey(bot, 'groq') && !engine.getKey(bot, 'openai')) {
            return message.reply('⚠️ Voice transcription needs GROQ_API_KEY. Owner: check .aikeys');
        }

        await message.reply('🎧 Transcribing…');
        try {
            let buffer = await media.download(content, type === 'audioMessage' ? 'audio' : 'video');
            let mimetype = content.mimetype || 'audio/ogg';
            if (type === 'videoMessage') {
                buffer = await media.audioFromVideo(buffer);
                mimetype = 'audio/mpeg';
                if (!buffer) return message.reply("That video doesn't seem to have any sound.");
            }
            const r = await engine.transcribe({ bot, buffer, mimetype, toMp3: media.toMp3 });
            if (!r.ok) return message.reply("❌ I couldn't transcribe that. Try a clearer or shorter audio.");
            return message.reply(`📝 *Transcript*\n\n${r.text}`);
        } catch (error) {
            console.error('[transcribe]', error.message);
            return message.reply('❌ Transcription failed. Please try again with a shorter or clearer audio message.');
        }
    },
};
