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
module.exports = { name: 'setpp', aliases: ['setbotpp', 'setprofilepic'], category: 'owner',
    reactions: { start: '😉' }, ownerOnly: true, execute: async (sock, m, { reply }) => { const q = m.quoted || m; const image = q.download ? await q.download().catch(() => null) : null; if (!image || !(q.mtype || '').includes('image')) return reply('Reply to an image.'); try { const profileJid = sock.user?.id || sock.user?.jid || sock.authState?.creds?.me?.id || sock.authState?.creds?.me?.jid;
            if (!profileJid) return reply('Bot profile JID is unavailable.');
            await sock.updateProfilePicture(profileJid, image); return reply('Profile picture updated.'); } catch (error) { return reply(`Profile picture update failed: ${error.message}`); } } };
