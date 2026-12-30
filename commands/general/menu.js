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

const tz    = require('../../lib/timezone');
const fs    = require('fs');
const path  = require('path');
const axios = require('axios');
const os    = require('os');
const { CAPTION } = require('../../lib/captionEngine');

const DEFAULT_THUMB = 'https://cdn.kord.live/serve/2ssBORnrHDAK.jpg';
const CACHED_IMG    = path.join(__dirname, '../../assets/menu.png');

const norm = (s) => String(s || '').toLowerCase().replace(/[\s_\-]+/g, ' ').trim();

const compactTz = (raw) => {
    const str = String(raw || '').trim();
    if (!str) return 'UTC';
    const offsetMatch = str.match(/\((GMT[+-]\d+(?::\d+)?|UTC[+-]\d+(?::\d+)?)\)/i);
    const zonePart = str.replace(/\s*\([^)]*\)\s*/g, '').trim();
    const city = zonePart.includes('/') ? zonePart.split('/').pop().replace(/_/g, ' ') : zonePart.replace(/_/g, ' ');
    if (offsetMatch && city.length > 10) return offsetMatch[1].toUpperCase();
    return offsetMatch ? `${city} (${offsetMatch[1].toUpperCase()})` : city;
};

const compactUptime = (d, h, min, s) => {
    const full = `${d}d-${h}h-${min}m-${s}s`;
    return full.length > 14 ? `${d}d ${h}h ${min}m` : full;
};

const sBoxRow = (index, label) => {
    const plainLen = String(label).replace(/\*/g, '').length;
    const indent = (index % 2 === 1 && plainLen <= 26) ? '    ' : '';
    return `║│ ${indent}↳ ${label}`;
};

module.exports = {
    name: 'menu',
    aliases: ['help', 'cmds', 'list'],
    category: 'general',
    reactions: { start: '💧' },
    description: 'Show all commands with ASTRALENA UI (.menu <category> for one category)',

    async execute(bot, m, args) {
        if ((args[0] || '').toLowerCase() === 'plugins') {
            const { listPlugins } = require('../../lib/pluginManager');
            const plugins = listPlugins(bot);
            if (!plugins.length) {
                return await m.reply(`📦 No plugin installed.\n\nUse ${bot.prefix}install <link> to add one.`);
            }
            const text = plugins
                .map((cmd, i) => `${i + 1}. ${bot.prefix}${cmd.name}${cmd.source ? `\n   ${cmd.source}` : ''}`)
                .join('\n');
            return await m.reply(`📦 *Installed Plugins* (${plugins.length})\n\n${text}`);
        }

        const c             = bot.config;
        const prefix        = bot.prefix || c.prefix || '.';
        const allCategories = bot.commandHandler.getAllCommands();

        const wanted = norm((args || []).join(' '));
        let categories = allCategories;
        let filterLabel = null;

        if (wanted) {
            const keys = Object.keys(allCategories);
            const key =
                keys.find(k => norm(k) === wanted) ||
                keys.find(k => norm(k).startsWith(wanted)) ||
                keys.find(k => norm(k).includes(wanted));

            if (!key) {
                const available = keys.map(k => `• ${prefix}menu ${k.toLowerCase()}`).join('\n');
                return await m.reply(
                    `❌ Category *${wanted}* not found.\n\n*Available categories:*\n${available}`
                );
            }
            categories  = { [key]: allCategories[key] };
            filterLabel = key;
        }

        const uniqueCount = filterLabel
            ? new Set(
                (categories[filterLabel] || [])
                    .filter(cmd => cmd?.name)
                    .map(cmd => cmd.name.toLowerCase())
              ).size
            : bot.commandHandler.getCommandCount();

        const up  = process.uptime();
        const d   = Math.floor(up / 86400);
        const h   = Math.floor((up % 86400) / 3600);
        const min = Math.floor((up % 3600) / 60);
        const s   = Math.floor(up % 60);

        const time = new Date().toLocaleTimeString('en-US', {
            hour: '2-digit', minute: '2-digit', second: '2-digit',
            hour12: true, timeZone: tz.get()
        }).toLowerCase();

        const getRam = () => {
            try {
                const total = os.totalmem();
                const used  = total - os.freemem();
                const u = (used / 1024 / 1024 / 1024).toFixed(1);
                const t = (total / 1024 / 1024 / 1024).toFixed(1);
                const pct = Math.round((used / total) * 100);
                return `${u}/${t}GB (${pct}%)`;
            } catch { return 'N/A'; }
        };

        const getHost = () => {
            const isPanelHost = [
                process.env.PTERODACTYL,
                process.env.PANEL,
                process.env.P_SERVER_UUID,
                process.env.P_SERVER_MEMORY,
                process.env.P_SERVER_PORT,
            ].find(Boolean);

            if (isPanelHost) return 'Pterodactyl (panel)';
            return process.env.HOSTNAME || os.hostname?.() || 'unknown-host';
        };

        const senderName = (m.pushName || m.sender?.split('@')[0] || 'Unknown').slice(0, 18);
        const readmore   = String.fromCharCode(0x200E).repeat(4001);

        const infoLines = [
            `*USER:* ${senderName}`,
            `*HOST:* ${getHost()}`,
            `*PREFIX:* ${prefix}`,
            `*CMDS:* ${uniqueCount}`,
            ...(filterLabel ? [`*CATEGORY:* ${filterLabel.toUpperCase()}`] : []),
            `*UPTIME:* ${compactUptime(d, h, min, s)}`,
            `*MODE:* ${(c.mode || 'private').toUpperCase()}`,
            `*STORAGE:* ${getRam()}`,
            `*TIME:* ${time}`,
            `*TZ:* ${compactTz(tz.label())}`,
        ];

        let text = '';
        text += `╔═══〔 𖣘 *${(c.settings?.title || c.botName || 'ASTRALENA AI').toUpperCase()}* 𖣘 〕═══❒\n`;
        text += `║╭───────────────◆\n`;
        infoLines.forEach((line, idx) => {
            text += `${sBoxRow(idx, line)}\n`;
        });
        text += `║╰───────────────◆\n`;
        text += `╚══════════════════❒\n\n`;
        text += `${readmore}\n`;

        for (const [category, commands] of Object.entries(categories)) {
            const seen = new Set();
            const uniqueCmds = [];
            for (const cmd of commands) {
                if (!cmd?.name) continue;
                const n = cmd.name.toLowerCase();
                if (seen.has(n)) continue;
                seen.add(n);
                uniqueCmds.push(`${prefix}${cmd.name}`);
            }

            text += `╔═══〔 𖣘 *${category.toUpperCase()}* 𖣘 〕═══❒\n`;
            text += `║╭───────────────◆\n`;
            uniqueCmds.forEach((cmdLabel, idx) => {
                text += `${sBoxRow(idx, cmdLabel)}\n`;
            });
            text += `║╰───────────────◆\n`;
            text += `╚══════════════════❒\n\n`;
        }

        if (CAPTION) {
            text += `\n${CAPTION}`;
        }

        text = text.trimEnd();

        const getMenuImage = async () => {
            const menuUrl = c.MENU_IMAGE || null;
            if (menuUrl) {
                try {
                    const res = await axios.get(menuUrl, { responseType: 'arraybuffer', timeout: 15000 });
                    fs.mkdirSync(path.dirname(CACHED_IMG), { recursive: true });
                    fs.writeFileSync(CACHED_IMG, res.data);
                    return Buffer.from(res.data);
                } catch {}
            }
            if (fs.existsSync(CACHED_IMG)) return fs.readFileSync(CACHED_IMG);
            try {
                const fallbackUrl = c.thumbUrl || DEFAULT_THUMB;
                const res = await axios.get(fallbackUrl, { responseType: 'arraybuffer', timeout: 15000 });
                fs.mkdirSync(path.dirname(CACHED_IMG), { recursive: true });
                fs.writeFileSync(CACHED_IMG, res.data);
                return Buffer.from(res.data);
            } catch { return null; }
        };

        const imgBuffer = await getMenuImage();

        await bot.sendMessage(
            m.chat,
            imgBuffer ? { image: imgBuffer, caption: text } : { text },
            { quoted: m }
        );
    }
};
