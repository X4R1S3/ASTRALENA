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

module.exports = {
    name: 'mdhelp',
    alias: ['syntaxhelp', 'languages'],
    desc: 'Show supported languages for syntax highlighting',
    category: 'utils',
    reactions: { start: '😀' },
    
    execute: async (sock, m, { reply, prefix }) => {
        try {
            const textLayout = `*🔖 Supported Languages*\n\n` +
                `*JavaScript* (js, javascript)\n` +
                `*Python* (py, python)\n` +
                `*TypeScript* (ts, typescript)\n` +
                `*Java* (java)\n` +
                `*C / C++* (c, cpp, c++)\n` +
                `*HTML* (html)\n` +
                `*CSS* (css)\n` +
                `*JSON* (json)\n` +
                `*PHP* (php)\n` +
                `*Ruby* (ruby)\n` +
                `*Go* (go)\n` +
                `*Rust* (rust)\n` +
                `*Kotlin* (kotlin)\n` +
                `*Swift* (swift)\n` +
                `*SQL* (sql)\n` +
                `*Bash* (bash, sh, shell)\n\n` +
                `💡 _Use ${prefix}md <lang> | <code> to format code_`;

            await sock.sendMessage(m.chat, {
                text: textLayout
            }, { quoted: m });

        } catch (error) {
            console.error('[MDHELP ERROR]', error.message || error);
            
            reply('📚 *Supported:* js, py, java, cpp, html, css, json, ts, go, rust, php, ruby, sql, bash');
        }
    }
};
