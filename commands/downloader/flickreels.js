'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'flickreels',
    name: 'flickreels',
    aliases: ['flick'],
    description: 'Download a FlickReels short-drama episode.',
});

module.exports.reactions = { start: '🐷' };
