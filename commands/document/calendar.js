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


const fs = require('fs');
const path = require('path');
const { CAPTION } = require('../../lib/captionEngine');
const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..', '..');


module.exports = {
    name: 'ics',
    aliases: ['calendar', 'event', 'makeics'],
    category: 'documents',
    reactions: { start: '😽' },
    description: 'Generate a calendar event (.ics) file.',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        const input = args.join(' ').trim();
        
        if (!input) {
            return await m.reply(`Usage: ${prefix}ics Title | Location | YYYY-MM-DD | HH:MM | Duration(min)\nExample: ${prefix}ics Meeting | Office | 2026-05-10 | 14:00 | 60`);
        }

        const parts = input.split('|').map(p => p.trim());
        const title = parts[0] || 'Event';
        const location = parts[1] || '';
        const date = parts[2] || new Date().toISOString().split('T')[0];
        const time = parts[3] || '12:00';
        const duration = parseInt(parts[4], 10) || 60;

        try {
            await m.reply('📅 Generating calendar event...');

            const startDate = new Date(`${date}T${time}:00`);
            if (isNaN(startDate.getTime())) {
                return await m.reply('❌ Invalid date or time format. Please use YYYY-MM-DD and HH:MM.');
            }

            const endDate = new Date(startDate.getTime() + duration * 60000);

            const formatDateToICS = (d) => {
                return d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
            };

            const startFormatted = formatDateToICS(startDate);
            const endFormatted = formatDateToICS(endDate);

            let ics = 'BEGIN:VCALENDAR\nVERSION:2.0\nBEGIN:VEVENT\n';
            ics += `DTSTART:${startFormatted}\n`;
            ics += `DTEND:${endFormatted}\n`;
            ics += `SUMMARY:${title}\n`;
            if (location) ics += `LOCATION:${location}\n`;
            ics += 'END:VEVENT\nEND:VCALENDAR';

            const tempDir = path.join(PROJECT_ROOT, 'temp');
            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
            }
            
            const safeTitle = title.replace(/[^a-zA-Z0-9]/g, '_');
            const filePath = path.join(tempDir, `event_${Date.now()}.ics`);
            
            fs.writeFileSync(filePath, ics);

            const caption = 
                `*📅 CALENDAR EVENT CREATED*\n\n` +
                `*Event:* ${title}\n` +
                (location ? `*Location:* ${location}\n` : '') +
                `*Date:* ${date} at ${time}\n` +
                `*Duration:* ${duration} mins`;

            await bot.sendMessage(m.chat, {
                document: fs.readFileSync(filePath),
                fileName: `${safeTitle}.ics`,
                mimetype: 'text/calendar',
                caption: caption
            }, { quoted: m });

            fs.unlinkSync(filePath);

        } catch (err) {
            console.error('[ICS ERROR]', err.message);
            await m.reply('❌ Failed to generate the calendar file. Please check your inputs and try again.');
        }
    }
};
