'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'moboreels',
    name: 'moboreels',
    aliases: ['mobo'],
    description: 'Download a MoboReels short-drama episode.',
});

module.exports.reactions = { start: '🐦' };
