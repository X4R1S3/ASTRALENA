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

const { prepareWAMessageMedia, generateMessageIDV2 } = require('../../lib/baileys');
const { CAPTION } = require('../../lib/captionEngine');

module.exports = {
    name: 'invite',
    alias: ['grouplink', 'glink'],
    category: 'Group',
    reactions: { start: '🥑' },
    groupOnly: true,
    adminOnly: true,

    async execute(bot, m, args) {
        try {
            if (!m.isGroup) {
                return await bot.sock.sendMessage(m.chat, { 
                    text: '`❖ GROUP ONLY!`' 
                }, { quoted: m });
            }

            const meta = await bot.sock.groupMetadata(m.chat);
            const groupName = meta.subject;

            let inviteCode;
            try {
                inviteCode = await bot.sock.groupInviteCode(m.chat);
            } catch (err) {
                return await bot.sock.sendMessage(m.chat, { 
                    text: '`❖ I need admin rights to generate the group link`' 
                }, { quoted: m });
            }

            const inviteLink = `https://chat.whatsapp.com/${inviteCode}?mode=gi_t`;

            let photoUrl = null;
            try {
                photoUrl = await bot.sock.profilePictureUrl(m.chat, 'image');
            } catch {}

            let hq = null;
            let smallThumb = null;
            if (photoUrl) {
                try {
                    const prepared = await prepareWAMessageMedia(
                        { image: { url: photoUrl } },
                        { upload: bot.sock.waUploadToServer, mediaTypeOverride: 'thumbnail-link' }
                    );
                    hq = prepared.imageMessage;
                    smallThumb = hq?.jpegThumbnail ? Buffer.from(hq.jpegThumbnail) : null;
                } catch (err) {
                    console.error('HQ THUMB UPLOAD ERROR:', err);
                }
            }

            const message = {
                extendedTextMessage: {
                    text: inviteLink,
                    matchedText: inviteLink,
                    canonicalUrl: inviteLink,
                    title: groupName,
                    description: `${meta.participants.length} members · WhatsApp Group Invite`,
                    previewType: 5,
                    jpegThumbnail: smallThumb || undefined,
                    ...(hq
                        ? {
                            thumbnailDirectPath: hq.directPath,
                            mediaKey: hq.mediaKey,
                            mediaKeyTimestamp: hq.mediaKeyTimestamp,
                            thumbnailWidth: hq.width,
                            thumbnailHeight: hq.height,
                            thumbnailSha256: hq.fileSha256,
                            thumbnailEncSha256: hq.fileEncSha256
                        }
                        : {})
                }
            };

            const messageId = generateMessageIDV2(bot.sock.user.id);
            await bot.sock.relayMessage(m.chat, message, { messageId });

        } catch (e) {
            console.error('GLINK ERROR:', e);
            return await bot.sock.sendMessage(m.chat, { 
                text: `\`☒ Error: ${e.message}\`` 
            }, { quoted: m });
        }
    }
};
                  
