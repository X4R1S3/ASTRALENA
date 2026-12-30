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


const sharp = require('sharp');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'collage',
    aliases: ['combine', 'merge'],
    category: 'media',
    reactions: { start: '😿' },
    description: 'Queue images and merge them into a customizable collage.',

    async execute(bot, m, args) {
        const prefix = bot.prefix || '.';
        const subcommand = args[0] ? args[0].toLowerCase() : null;
        const sessionKey = `${m.sender}_${m.chat}`;

        if (!global.collageSessions) global.collageSessions = new Map();

        if (subcommand === 'add') {
            const quoted = m.quoted;
            const isImage = quoted && (
                quoted.mtype === 'imageMessage' || 
                quoted.type === 'image' ||
                quoted.mimetype?.startsWith('image/')
            );

            if (!isImage) {
                return await m.reply(`❌ Please reply to an image.\nUsage: Reply to photo with *${prefix}collage add*`);
            }

            let imgBuffer;
            try {
                imgBuffer = await quoted.download();
            } catch (err) {
                return await m.reply('❌ Failed to download the image.');
            }

            if (!imgBuffer) return await m.reply('❌ The downloaded image is empty or corrupted.');

            let session = global.collageSessions.get(sessionKey);
            if (!session) {
                session = { images: [], layout: 'grid' };
                global.collageSessions.set(sessionKey, session);
            }
            
            session.images.push(imgBuffer);

            return await m.reply(`*✅ Image added!*\nTotal images: ${session.images.length}\n_Type ${prefix}collage push to generate._`);
        }

        if (subcommand === 'clear') {
            global.collageSessions.delete(sessionKey);
            return await m.reply('*🧹 Collage queue cleared!*');
        }

        if (subcommand === 'push') {
            const session = global.collageSessions.get(sessionKey);
            
            if (!session || session.images.length < 2) {
                return await m.reply(`❌ You need at least 2 images to make a collage. Use *${prefix}collage add* on replied images first.`);
            }

            let layout = args[1]?.toLowerCase() || session.layout || 'grid';
            if (!['grid', 'row', 'col', 'column'].includes(layout)) {
                layout = 'grid';
            }

            await m.reply('🖼️ Generating collage...');

            try {
                const images = session.images;
                const SIZE = 512;
                const GAP = 4;
                const count = images.length;
                
                const isRow = layout === 'row';
                const isCol = layout === 'col' || layout === 'column';
                const isGrid = layout === 'grid';

                const resized = await Promise.all(
                    images.map(buf =>
                        sharp(buf)
                            .resize(SIZE, SIZE, { fit: 'cover', position: 'centre' })
                            .png()
                            .toBuffer()
                    )
                );

                let collageBuffer;

                if (isRow || (isGrid && count === 2)) {
                    const totalW = SIZE * count + GAP * (count - 1);
                    const base = sharp({
                        create: { width: totalW, height: SIZE, channels: 4, background: { r: 20, g: 20, b: 20, alpha: 1 } }
                    });
                    const composites = resized.map((buf, i) => ({
                        input: buf,
                        left: i * (SIZE + GAP),
                        top: 0
                    }));
                    collageBuffer = await base.composite(composites).jpeg({ quality: 92 }).toBuffer();
                    
                } else if (isCol) {
                    const totalH = SIZE * count + GAP * (count - 1);
                    const base = sharp({
                        create: { width: SIZE, height: totalH, channels: 4, background: { r: 20, g: 20, b: 20, alpha: 1 } }
                    });
                    const composites = resized.map((buf, i) => ({
                        input: buf,
                        left: 0,
                        top: i * (SIZE + GAP)
                    }));
                    collageBuffer = await base.composite(composites).jpeg({ quality: 92 }).toBuffer();
                    
                } else {
                    const cols = count <= 2 ? count : 2;
                    const rows = Math.ceil(count / cols);
                    const totalW = cols * SIZE + GAP * (cols - 1);
                    const totalH = rows * SIZE + GAP * (rows - 1);
                    
                    const base = sharp({
                        create: { width: totalW, height: totalH, channels: 4, background: { r: 20, g: 20, b: 20, alpha: 1 } }
                    });
                    const composites = resized.map((buf, i) => ({
                        input: buf,
                        left: (i % cols) * (SIZE + GAP),
                        top: Math.floor(i / cols) * (SIZE + GAP)
                    }));
                    collageBuffer = await base.composite(composites).jpeg({ quality: 92 }).toBuffer();
                }

                await bot.sendMessage(m.chat, {
                    image: collageBuffer,
                    caption: `*🖼️ COLLAGE GENERATED*\n*Images:* ${count} | *Layout:* ${layout.toUpperCase()}`
                }, { quoted: m });

                global.collageSessions.delete(sessionKey);

            } catch (err) {
                console.error('[COLLAGE PUSH ERROR]', err.message);
                await m.reply('❌ Failed to generate the collage. Please ensure all uploaded files are valid images.');
            }
            return;
        }

        let helpText = `*🖼️ COLLAGE BUILDER*\n\n`;
        helpText += `*Usage:*\n`;
        helpText += `*1.* Reply to an image with *${prefix}collage add*\n`;
        helpText += `*2.* Repeat for 2 or more images\n`;
        helpText += `*3.* Generate with *${prefix}collage push*\n\n`;
        helpText += `*Commands:*\n`;
        helpText += `• ${prefix}collage add → Add image\n`;
        helpText += `• ${prefix}collage clear → Reset queue\n`;
        helpText += `• ${prefix}collage push [row|col|grid] → Generate\n`;
        
        return await m.reply(helpText);
    }
};
                  
