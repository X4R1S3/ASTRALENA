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

const fs = require('fs-extra');
const path = require('path');
const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');

const axios = require('axios');
const { getVar } = require('./utils');

const ROOT = PROJECT_ROOT;
const PLUGINS_DIR = path.join(ROOT, 'plugins');
const API_BASE_DEFAULT = 'https://astralena-ai-j8wh.onrender.com';

function getApiBase(bot) {
    return getVar(bot, 'apiBase', API_BASE_DEFAULT).replace(/\/+$/, '');
}

function cleanName(name) {
    return String(name || '')
        .toLowerCase()
        .replace(/[^a-z0-9_-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64);
}

function pluginPath(name) {
    const clean = cleanName(name);
    if (!clean) throw new Error('Invalid plugin name.');
    return path.join(PLUGINS_DIR, `${clean}.js`);
}

function toRawUrl(input, bot) {
    const url = String(input || '').trim();
    if (!/^https?:\/\//i.test(url)) throw new Error('Send a valid http(s) plugin link.');

    let parsed;
    try { parsed = new URL(url); } catch { throw new Error('Invalid plugin URL.'); }

    if (parsed.hostname === 'gist.github.com') {
        const parts = parsed.pathname.split('/').filter(Boolean);
        const gistId = parts[1] || parts[0];
        if (!gistId) throw new Error('Invalid GitHub Gist link.');
        return { url: `https://gist.githubusercontent.com/${parts[0]}/${gistId}/raw`, format: 'text' };
    }

    if (parsed.hostname === 'github.com') {
        const parts = parsed.pathname.split('/').filter(Boolean);
        const blob = parts.indexOf('blob');
        if (parts.length >= 5 && blob === 2) {
            const owner = parts[0];
            const repo = parts[1];
            const branch = parts[3];
            const file = parts.slice(4).join('/');
            return { url: `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${file}`, format: 'text' };
        }
    }

    const pageMatch = parsed.pathname.match(/\/plugins\/([A-Za-z0-9_-]+)\/?$/);
    if (pageMatch) {
        const id = pageMatch[1];
        return { url: `${getApiBase(bot)}/api/plugins/${id}`, format: 'json' };
    }

    return { url, format: 'text' };
}

async function fetchPluginCode(link, bot) {
    const { url, format } = toRawUrl(link, bot);
    const res = await axios.get(url, {
        timeout: 30000,
        responseType: 'text',
        transformResponse: [data => data],
        validateStatus: () => true
    });

    if (res.status < 200 || res.status >= 300) {
        throw new Error(`Fetch failed: HTTP ${res.status}`);
    }

    let code;
    if (format === 'json') {
        let parsed;
        try {
            parsed = JSON.parse(res.data);
        } catch {
            throw new Error('Plugin lookup did not return valid JSON.');
        }
        code = String(parsed?.code || '').trim();
        if (!code) throw new Error('That plugin has no code on record.');
    } else {
        code = String(res.data || '').trim();
    }

    if (!code) throw new Error('Plugin link returned empty code.');
    if (!/module\.exports|exports\./.test(code)) {
        throw new Error('Plugin must export a command with module.exports.');
    }

    return { code, url };
}

function restoreRegistry(bot, snapshot) {
    bot.commands.clear();
    for (const [key, value] of snapshot) bot.commands.set(key, value);
}

async function saveAndLoad(bot, link, onName) {
    try {
        const { url: wantedUrl } = toRawUrl(link, bot);
        const same = listPlugins(bot).find(c => c.source === wantedUrl);
        if (same) return { skipped: true, command: same, source: wantedUrl };
    } catch {   }

    const { code, url } = await fetchPluginCode(link, bot);
    await fs.ensureDir(PLUGINS_DIR);

    const codeWithSource = `// @source: ${url}\n${code}`;

    const tempPath = path.join(PLUGINS_DIR, `.install-${Date.now()}.js`);
    await fs.writeFile(tempPath, codeWithSource);

    const snapshot = new Map(bot.commands);
    const dropTemp = async () => {
        try { delete require.cache[require.resolve(tempPath)]; } catch {}
        try { await fs.remove(tempPath); } catch {}
    };

    try {
        const first = bot.commandHandler.loadPluginFile(tempPath);
        const loaded = Array.isArray(first) ? first : [first];
        const command = loaded[0];
        if (!command?.name) throw new Error('Plugin has no command name.');
        if (typeof onName === 'function') { try { await onName(command.name); } catch {} }

        const before = snapshot.get(String(command.name).toLowerCase());
        if (before && !before.__plugin) {
            throw new Error(`Command "${command.name}" already exists as a built-in command.`);
        }

        if (before && before.__plugin) {
            restoreRegistry(bot, snapshot);
            await dropTemp();
            return { skipped: true, command: before, source: url };
        }

        const finalPath = pluginPath(command.name);
        await fs.move(tempPath, finalPath, { overwrite: true });
        for (const c of loaded) bot.commandHandler.unloadPlugin(c.name);
        const reloaded = bot.commandHandler.loadPluginFile(finalPath);
        const finalCommands = Array.isArray(reloaded) ? reloaded : [reloaded];
        for (const c of finalCommands) c.source = url;

        return { command: finalCommands[0], commands: finalCommands, file: finalPath, source: url };
    } catch (e) {
        try { restoreRegistry(bot, snapshot); } catch {}
        await dropTemp();
        throw e;
    }
}

async function removePlugin(bot, name) {
    const command = bot.commandHandler.unloadPlugin(name);
    const file = command?.__pluginFile || pluginPath(name);
    await fs.remove(file);
    return command;
}

function listPlugins(bot) {
    const seen = new Set();
    const plugins = [];
    for (const command of bot.commands.values()) {
        if (!command.__plugin || !command.source || seen.has(command.name)) continue;
        seen.add(command.name);
        plugins.push(command);
    }
    return plugins;
}

module.exports = {
    PLUGINS_DIR,
    cleanName,
    pluginPath,
    toRawUrl,
    saveAndLoad,
    removePlugin,
    listPlugins
};
                    
