const crypto = require('crypto');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = {
    name: 'password',
    aliases: ['passwd', 'genpass'],
    category: 'tools',
    reactions: { start: '🤍' },
    description: 'Generate a secure random password',
    execute: async (sock, m, args) => {
        const length = Math.min(Math.max(Number.parseInt(args[0], 10) || 16, 6), 64);
        const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
        const bytes = crypto.randomBytes(length);
        const password = [...bytes].map(byte => alphabet[byte % alphabet.length]).join('');
        return m.reply(`🔐 Password (${length} chars):\n${password}`);
    }
};
