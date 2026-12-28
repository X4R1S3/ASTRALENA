'use strict';
const ct = require('../../lib/chatTheme');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = {
    name: 'themeprobe',
    aliases: ['themecheck'],
    category: 'owner',
    description: 'Show how this build sends chat themes (diagnostic)',
    ownerOnly: true,

    async execute(bot, m, args) {
        const reply = args.reply || (t => m.reply(t));
        try {
            const r = await ct.themeRoute(bot.sock);
            return reply([
                'Chat theme diagnostic',
                `Library: ${r.library} ${r.version}`,
                `Route used: ${r.route}`,
                `Native { chatTheme } support: ${r.native ? 'yes' : 'no'}`,
                `relayMessage available: ${r.hasRelay ? 'yes' : 'no'}`,
                `Library knows ChatThemeSetting: ${r.protoOk ? 'yes' : 'no'}`,
                `Message encoder available: ${r.hasEncode ? 'yes' : 'no'}`,
                `Doodle colour fields in proto: ${r.solidDoodleFields ? 'yes' : 'no'}`,
                `ChatThemeSetting fields: ${r.themeFields.join(', ') || 'none (hand-encoded)'}`,
                `Solid colour fields: ${r.solidFields.join(', ') || 'none (hand-encoded)'}`,
                '',
                'Now run .chattheme yellow, then send me the [DEBUG-THEME] line from the console.',
            ].join('\n'));
        } catch (e) {
            return reply(`✘ Probe failed: ${e.message}`);
        }
    },
};
