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


const crypto = require('crypto');
const axios  = require('axios');
const fs     = require('fs-extra');
const path   = require('path');
const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');

const { spawn } = require('child_process');
const {
    downloadContentFromMessage,
    generateWAMessageContent,
    generateWAMessageFromContent,
} = require('./baileys');

let ffmpegPath = null;
try { ffmpegPath = require('ffmpeg-static'); } catch { ffmpegPath = null; }

const COLORS = {
    blue: '#34B7F1',
    green: '#25D366',
    yellow: '#FFD700',
    orange: '#FF8C00',
    red: '#FF3B30',
    purple: '#9C27B0',
    gray: '#9E9E9E',
    black: '#000000',
    white: '#FFFFFF',
    cyan: '#00BCD4',
    teal: '#009688',
    lime: '#8BC34A',
    pink: '#E91E63',
    indigo: '#3F51B5',
    navy: '#1A237E',
    gold: '#C9A227',
    brown: '#795548',
    silver: '#B0BEC5',
};
const TEXT_BG_COLOR = COLORS.purple;

const GROUP_JID_RE = /^\d+@g\.us$/i;
const HEX_RE       = /^#?[0-9a-f]{6}$/i;
const LINK_RE      = /https?:\/\/chat\.whatsapp\.com\/\S+/i;

function toArgb(color) {
    if (typeof color === 'number') return color >>> 0;
    const hex = String(color || '').trim().replace(/^#/, '');
    return parseInt(hex.length <= 6 ? `FF${hex.padStart(6, '0')}` : hex, 16) >>> 0;
}

const ID_DB   = path.join(PROJECT_ROOT, 'database/gstatus-ids.json');
const loadIds = () => { try { return JSON.parse(fs.readFileSync(ID_DB, 'utf8')); } catch { return {}; } };
const saveId  = (jid, msgId) => {
    if (!msgId) return;
    fs.ensureDirSync(path.dirname(ID_DB));
    const db = loadIds();
    if (!db[jid]) db[jid] = [];
    db[jid].push(msgId);
    fs.writeFileSync(ID_DB, JSON.stringify(db, null, 2));
};
const clearIds = (jid) => {
    const db  = loadIds();
    const ids = db[jid] || [];
    delete db[jid];
    fs.ensureDirSync(path.dirname(ID_DB));
    fs.writeFileSync(ID_DB, JSON.stringify(db, null, 2));
    return ids;
};


async function downloadMedia(mediaMsg, type) {
    const stream = await downloadContentFromMessage(mediaMsg, type);
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return Buffer.concat(chunks);
}

function encodeOpus(buffer) {
    return new Promise((resolve) => {
        if (!ffmpegPath) return resolve(buffer);
        const args = [
            '-hide_banner', '-loglevel', 'error',
            '-i', 'pipe:0',
            '-vn', '-c:a', 'libopus', '-b:a', '64k',
            '-ar', '48000', '-ac', '1', '-f', 'ogg', 'pipe:1',
        ];
        const ff = spawn(ffmpegPath, args);
        const chunks = [];
        ff.stdout.on('data', c => chunks.push(c));
        ff.on('error', () => resolve(buffer));
        ff.on('close', code => resolve(code === 0 && chunks.length ? Buffer.concat(chunks) : buffer));
        ff.stdin.on('error', () => {});
        ff.stdin.end(buffer);
    });
}

async function fetchLinkPreview(url) {
    const result = { title: null, description: null, imageBuffer: null };
    try {
        const res = await axios.get(url, {
            timeout: 10000,
            responseType: 'text',
            headers: { 'User-Agent': 'WhatsApp/2.23.20.0 A' },
            maxRedirects: 5,
        });
        const html = res.data || '';

        const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1]
                      || html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1];
        if (ogTitle) result.title = ogTitle.trim().slice(0, 120);

        const ogDesc = html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)?.[1]
                     || html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)?.[1];
        if (ogDesc) result.description = ogDesc.trim().slice(0, 300);

        const imgUrl = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1];
        if (imgUrl) {
            const absImg = imgUrl.startsWith('http') ? imgUrl : new URL(imgUrl, url).href;
            try {
                const imgRes = await axios.get(absImg, {
                    timeout: 12000,
                    responseType: 'arraybuffer',
                    headers: { 'User-Agent': 'WhatsApp/2.23.20.0 A' },
                });
                if (imgRes.data?.length > 1000) result.imageBuffer = Buffer.from(imgRes.data);
            } catch {}
        }
    } catch {}
    return result;
}

async function getGroupParticipantJids(sock, groupJid) {
    try {
        const meta = await sock.groupMetadata(groupJid);
        return (meta?.participants || []).map(p => p.id).filter(Boolean);
    } catch {
        return [];
    }
}

async function postGroupStatus(sock, groupJid, content) {
    const { backgroundColor, ...messageContent } = content;

    try {
        return await sock.sendMessage(
            groupJid,
            {
                ...messageContent,
                backgroundColor,
                groupStatus: true,
            },
            { backgroundColor }
        );
    } catch (e) {
        console.error('[gcstatus] groupStatus:true path failed, falling back to relay:', e.message);
    }

    try {
        const inner = await generateWAMessageContent(messageContent, {
            upload: sock.waUploadToServer,
            backgroundColor,
        });
        if (inner?.extendedTextMessage) {
            if (backgroundColor !== undefined) {
                inner.extendedTextMessage.backgroundArgb = toArgb(backgroundColor);
            }
            inner.extendedTextMessage.contextInfo = {
                ...(inner.extendedTextMessage.contextInfo || {}),
                isGroupStatus: true,
            };
        }

        const secret = crypto.randomBytes(32);
        const msg = generateWAMessageFromContent(
            groupJid,
            {
                messageContextInfo: { messageSecret: secret },
                groupStatusMessageV2: { message: { ...inner, messageContextInfo: { messageSecret: secret } } },
            },
            {}
        );

        const statusJidList = await getGroupParticipantJids(sock, groupJid);
        await sock.relayMessage(groupJid, msg.message, {
            messageId: msg.key.id,
            statusJidList,
            additionalAttributes: { messageId: msg.key.id },
        });
        return msg;
    } catch (error) {
        console.error('[gcstatus] colored relay failed, using high-level status send:', error.message);
        return sock.sendMessage(
            groupJid,
            {
                ...messageContent,
                backgroundColor,
                groupStatus: true,
            },
            { backgroundColor }
        );
    }
}

function getQuoted(m) {
    const ctx = m.msg?.contextInfo || m.message?.extendedTextMessage?.contextInfo;
    let quoted = ctx?.quotedMessage;
    if (!quoted) return null;
    for (const vt of ['viewOnceMessage', 'viewOnceMessageV2', 'viewOnceMessageV2Extension']) {
        if (quoted[vt]) { quoted = quoted[vt]?.message || quoted[vt]; break; }
    }
    return quoted;
}

async function deleteTrackedStatuses(sock, groupJid) {
    const ids = clearIds(groupJid);
    if (!ids.length) return { deleted: 0, failed: 0, hadAny: false };

    let deleted = 0, failed = 0;
    for (const msgId of ids) {
        try {
            if (typeof sock.deleteGroupStatus === 'function') {
                await sock.deleteGroupStatus(groupJid, { remoteJid: groupJid, fromMe: true, id: msgId });
            } else {
                await sock.sendMessage(groupJid, { delete: { remoteJid: groupJid, fromMe: true, id: msgId } });
            }
            deleted++;
        } catch { failed++; }
        await new Promise(r => setTimeout(r, 300));
    }
    return { deleted, failed, hadAny: true };
}

function parsePipeArgs(raw) {
    const segments = raw.split('|').map(s => s.trim());
    const text = segments[0] || '';
    let backgroundColor = null;
    let target = null;
    for (const seg of segments.slice(1)) {
        if (!seg) continue;
        if (seg.toLowerCase() === 'all') { target = 'all'; continue; }
        if (GROUP_JID_RE.test(seg))      { target = seg; continue; }
        const match = seg.match(/^(bg|background):(.+)$/i);
        const kind = match ? match[1].toLowerCase() : null;
        const value = match ? match[2].trim() : seg;
        const normalized = value.toLowerCase();
        const color = COLORS[normalized] ||
            (HEX_RE.test(value) ? (value.startsWith('#') ? value : `#${value}`) : null);
        if (!color) continue;
        if (kind === 'bg' || kind === 'background') backgroundColor = color;
        else if (!kind && !backgroundColor) backgroundColor = color;
    }
    return { text, backgroundColor, target };
}

async function deliver(sock, targetInfo, buildContent) {
    if (targetInfo.mode === 'single') {
        const content = await buildContent();
        const res = await postGroupStatus(sock, targetInfo.jid, content);
        saveId(targetInfo.jid, res?.key?.id);
        return { broadcast: false, success: 1, failed: 0 };
    }

    let groupIds;
    try {
        const groups = await sock.groupFetchAllParticipating();
        groupIds = Object.keys(groups);
    } catch (err) {
        throw new Error(`Couldn't list groups: ${err.message}`);
    }
    if (!groupIds.length) throw new Error('Bot is not in any groups.');

    const content = await buildContent();
    let success = 0, failed = 0;
    for (const gid of groupIds) {
        try {
            const res = await postGroupStatus(sock, gid, content);
            saveId(gid, res?.key?.id);
            success++;
        } catch { failed++; }
        await new Promise(r => setTimeout(r, 500));
    }
    return { broadcast: true, success, failed };
}

module.exports = {
    COLORS,
    TEXT_BG_COLOR,
    GROUP_JID_RE,
    HEX_RE,
    LINK_RE,
    downloadMedia,
    encodeOpus,
    fetchLinkPreview,
    getGroupParticipantJids,
    postGroupStatus,
    getQuoted,
    deleteTrackedStatuses,
    parsePipeArgs,
    deliver,
};

  
