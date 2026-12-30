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


const fs    = require('fs-extra');
const path  = require('path');
const chalk = require('chalk');
const theme = {
    botName: process.env.BOT_NAME || 'ASTRALENA AI',
    admin: 'Admin only commands!.',
    botAdmin: 'Admin privilege required !.',
    owner: 'Owner only commands !.',
};

class CommandHandler {
    constructor(bot) {
        this.bot         = bot;
        const PROJECT_ROOT = process.env.ASTRALENA_PROJECT_ROOT || path.join(__dirname, '..');
        this.commandsDir = path.join(PROJECT_ROOT, 'commands');
        this.pluginsDir  = path.join(PROJECT_ROOT, 'plugins');
    }

    async loadCommands() {
        this.bot.commands.clear();

        let loaded = 0;
        let failed = 0;

        const loadedFiles = new Set();

        const categories = fs.readdirSync(this.commandsDir)
            .filter(f => fs.statSync(path.join(this.commandsDir, f)).isDirectory());

        for (const category of categories) {
            const categoryPath = path.join(this.commandsDir, category);
            const files = fs.readdirSync(categoryPath).filter(f => f.endsWith('.js'));

            for (const file of files) {
                try {
                    const filePath     = path.join(categoryPath, file);
                    const resolvedPath = require.resolve(filePath);

                    if (loadedFiles.has(resolvedPath)) continue;
                    loadedFiles.add(resolvedPath);

                    delete require.cache[resolvedPath];

                    const command = require(filePath);

                    if (command.name && command.execute) {
                        command.category = category;
                        this.wrapCommandReactions(command);

                        if (!this.bot.commands.has(command.name.toLowerCase()))
                            this.bot.commands.set(command.name.toLowerCase(), command);

                        const aliasList = command.aliases || command.alias || [];
                        const aliases   = Array.isArray(aliasList) ? aliasList : [aliasList];
                        for (const alias of aliases) {
                            if (!alias) continue;
                            const key = String(alias).toLowerCase();
                            if (!this.bot.commands.has(key))
                                this.bot.commands.set(key, command);
                        }

                        loaded++;
                    } else if (command?.commands && typeof command.run === 'function') {
                        const migrated = this.loadPluginFile(filePath);
                        loaded += Array.isArray(migrated) ? migrated.length : 1;
                    }
                } catch (err) {
                    failed++;
                }
            }
        }

        const pluginResult = this.loadPlugins();
        loaded += pluginResult.loaded;
        failed += pluginResult.failed;

        const registeredCommandCount = this.getCommandCount();

        this.bot.totalCmds    = registeredCommandCount + failed;
        this.bot.successCmds  = registeredCommandCount;
        this.bot.failedCmds   = failed;

        return { loaded: registeredCommandCount, failed };
    }

    wrapCommandReactions(command) {
        if (command.__reactionsWrapped || typeof command.execute !== 'function') return command;
        const originalExecute = command.execute;
        command.__origExecute = originalExecute;
        const reactions = command.reactions || { start: '⏳', success: '✅' };
        command.execute = async (...args) => {
            const sock = args[0];
            const message = args[1];
            const target = sock?.sock || sock;
            const enabled = sock?.config?.cmdReact?.enabled === true;
            const key = message?.key;
            const chat = message?.chat;
            if (enabled && key && target?.sendMessage) {
                await target.sendMessage(chat, { react: { text: reactions.start, key } }).catch(() => {});
            }
            try {
                return await originalExecute(...args);
            } finally {
                if (enabled && key && target?.sendMessage) {
                    await target.sendMessage(chat, { react: { text: '', key } }).catch(() => {});
                }
            }
        };
        command.__reactionsWrapped = true;
        return command;
    }

    loadPlugins() {
        fs.ensureDirSync(this.pluginsDir);

        let loaded = 0;
        let failed = 0;
        const files = this.findPluginFiles(this.pluginsDir);

        for (const filePath of files) {
            try {
                const command = this.loadPluginFile(filePath);
                if (command) loaded += Array.isArray(command) ? command.length : 1;
            } catch (err) {
                failed++;
                console.error(`[plugin-load] ${path.relative(this.projectRoot || path.join(__dirname, '..'), filePath)}: ${err?.stack || err}`);
            }
        }

        return { loaded, failed };
    }

    findPluginFiles(directory) {
        const files = [];
        for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
            const filePath = path.join(directory, entry.name);
            if (entry.isDirectory()) files.push(...this.findPluginFiles(filePath));
            else if (entry.isFile() && entry.name.endsWith('.js') && !entry.name.startsWith('.')) files.push(filePath);
        }
        return files.sort();
    }

    loadPluginFile(filePath) {
        const resolvedPath = require.resolve(filePath);
        delete require.cache[resolvedPath];

        let sourceUrl = null;
        try {
            const raw = fs.readFileSync(filePath, 'utf8');
            const m = raw.match(/^\/\/\s*@source:\s*(\S+)/m);
            if (m) sourceUrl = m[1];
        } catch {}

        const exported = require(filePath);
        const definitions = Array.isArray(exported) ? exported : [exported];
        const loaded = [];

        for (const definition of definitions) {
            if (!definition?.commands || typeof definition.run !== 'function') continue;
            const names = Array.isArray(definition.commands) ? definition.commands : [definition.commands];
            const command = {
                name: String(names[0]),
                aliases: names.slice(1).map(String),
                description: definition.description,
                category: definition.category || path.basename(path.dirname(filePath)),
                reactions: definition.reactions,
                permission: definition.permission,
                source: sourceUrl,
                groupOnly: definition.group === true && definition.private !== true,
                ownerOnly: definition.permission === 'owner',
                adminOnly: definition.permission === 'admin',
                sudoOnly: definition.permission === 'sudo',
                execute: async (sock, message, args, cmdName = '') => {
                    const target = sock?.sock || sock;
                    const reply = text => target.sendMessage(message.chat, { text: String(text) }, { quoted: message });
                    const bot = this.bot;

                    let groupMetadata = null;
                    let isAdmin = false;
                    let isBotAdmin = false;
                    if (message.isGroup) {
                        try { groupMetadata = await require('./groupMetaCache').get(target, message.chat); } catch {}
                        try { isAdmin = await bot.permission.isAdmin(message.chat, message.sender, message._participantRaw); } catch {}
                        try { isBotAdmin = await bot.permission.isBotAdmin(message.chat); } catch {}
                    }
                    let isOwner = false;
                    try { isOwner = !!message.key?.fromMe || bot.permission.isOwner(message.sender); } catch {}

                    const ctx = {
                        jid: message.chat,
                        from: message.sender,
                        sender: message.sender,
                        reply,
                        sock: target,
                        m: message,
                        command: cmdName,
                        args: args || [],
                        isGroup: !!message.isGroup,
                        isAdmin,
                        isBotAdmin,
                        isOwner,
                        mentionedJid: message.mentions || [],
                        contextInfo: message.msg?.contextInfo || message.message?.extendedTextMessage?.contextInfo || {},
                        groupMetadata,
                        pushName: message.pushName || message.pushname || '',
                        pushname: message.pushName || message.pushname || '',
                        theme,
                    };

                    return definition.run(target, message, args || [], ctx);
                },
            };
            this.wrapCommandReactions(command);
            command.__origExecute = definition.run;
            command.__plugin = true;
            command.__pluginFile = resolvedPath;
            this.registerCommand(command, true);
            loaded.push(command);
        }

        if (!loaded.length && (!exported?.name || typeof exported.execute !== 'function')) {
            throw new Error('Plugin must export a command or command definitions.');
        }
        if (loaded.length) return loaded;
        exported.category = exported.category || 'plugin';
        exported.source = sourceUrl;
        this.wrapCommandReactions(exported);
        exported.__plugin = true;
        exported.__pluginFile = resolvedPath;
        this.registerCommand(exported, true);
        return exported;
    }

    registerCommand(command, allowReplacePlugin = false) {
        const names = [command.name, ...(Array.isArray(command.aliases || command.alias)
            ? (command.aliases || command.alias)
            : [command.aliases || command.alias]
        )].filter(Boolean).map(n => String(n).toLowerCase());

        const available = names.filter(name => {
            const existing = this.bot.commands.get(name);
            return !existing || (allowReplacePlugin && existing.__plugin);
        });

        for (const name of available) {
            this.bot.commands.set(name, command);
        }

        return available.length > 0;
    }

    unloadPlugin(name) {
        const command = this.getCommand(name);
        if (!command?.__plugin) return null;

        for (const [key, cmd] of [...this.bot.commands.entries()]) {
            if (cmd === command) this.bot.commands.delete(key);
        }

        if (command.__pluginFile) {
            delete require.cache[command.__pluginFile];
        }

        return command;
    }

    getCommand(name) {
        return this.bot.commands.get(name?.toLowerCase());
    }

    getCommandCount() {
        const names = new Set();
        for (const cmd of this.bot.commands.values()) {
            if (cmd?.name) names.add(String(cmd.name).toLowerCase());
        }
        return names.size;
    }

    getRegisteredNameCount() {
        return this.bot.commands.size;
    }

    getAllCommands() {
        const categories = {};
        for (const [name, cmd] of this.bot.commands) {
            if (!categories[cmd.category]) categories[cmd.category] = [];
            if (cmd.name === name) categories[cmd.category].push(cmd);
        }
        return categories;
    }
}

module.exports = CommandHandler;



                     
