'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'savetube',
    name: 'savetube',
    aliases: ['stube'],
    description: 'Download a video from a SaveTube link.',
});

module.exports.reactions = { start: '🐍' };
