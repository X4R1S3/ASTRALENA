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
const { CAPTION } = require('../../lib/captionEngine');
 
const fmt = (value) => String(value ?? '');
 
if (!global.lastBotMsg) global.lastBotMsg = new Map();
 
module.exports = {
    commands:    ['edit', 'editmsg', 'correct'],
    category: 'admin',
    reactions: { start: '☠️' },
    description: 'Edit a previously sent bot message (reply to the bot\'s message)',
    usage:       'Reply to a bot message + .edit New text here',
    permission:  'admin',
    group:       true,
    private:     true,
 
    run: async (sock, message, args, ctx) => {
        const { jid, isAdmin, isOwner, contextInfo, reply } = ctx;
 
        if (!isAdmin && !isOwner) return reply(fmt('Only admins can edit bot messages.'));
 
        const newText = args.join(' ').trim();
        if (!newText) {
            return reply(fmt(
                `*Edit Bot Message*\n\n` +
                `Reply to any message the bot sent, then:\n` +
                `\`.edit The corrected text here\``
            ));
        }
 
        const ctxInfo    = message.message?.extendedTextMessage?.contextInfo;
        const stanzaId   = ctxInfo?.stanzaId;
        const participant = ctxInfo?.participant;
 
        if (!stanzaId) {
            const lastKey = global.lastBotMsg?.get(jid);
            if (!lastKey) {
                return reply(fmt('Reply to a bot message to edit it, or send a message first.'));
            }
            try {
                await sock.sendMessage(jid, {
                    text: fmt(newText),
                    edit: lastKey,
                });
                return;
            } catch (err) {
                return reply(fmt(`Edit failed: ${err.message}`));
            }
        }
 
        const editKey = {
            remoteJid:   jid,
            fromMe:      !participant,
            id:          stanzaId,
            participant: participant || undefined,
        };
 
        try {
            await sock.sendMessage(jid, {
                text: fmt(newText),
                edit: editKey,
            });
        } catch (err) {
            reply(fmt(`Could not edit make sure you replied to a *bot* message.\n\n${err.message}`));
        }
    }
};
