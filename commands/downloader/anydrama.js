'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'anydrama',
    name: 'anydrama',
    aliases: ['adrama'],
    description: 'Download a short-drama episode from any AnyDrama catalog page.',
});

module.exports.reactions = { start: '🐭' };
