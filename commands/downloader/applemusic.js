'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'applemusic',
    name: 'applemusic',
    aliases: ['apple', 'amusic', 'applemusicdl'],
    description: 'Download an Apple Music track as audio.',
});

module.exports.reactions = { start: '🐰' };
