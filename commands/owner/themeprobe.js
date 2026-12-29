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
            const lines = [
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
            ];
            const cmp = await ct.probeEncodedComparison();
            if (cmp.proto || cmp.native) {
                lines.push('', 'Dry-run yellow (encoded bytes decoded back):');
                if (cmp.proto) lines.push(`proto: ${JSON.stringify(cmp.proto)}`);
                if (cmp.native) lines.push(`native: ${JSON.stringify(cmp.native)}`);
            }
            const last = ct.getLastThemeDiag();
            lines.push('', 'Last actual send:', ct.formatThemeDiag(last));
            return reply(lines.join('\n'));
        } catch (e) {
            return reply(`✘ Probe failed: ${e.message}`);
        }
    },
};
