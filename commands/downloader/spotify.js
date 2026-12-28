'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'spotify',
    name: 'spotify',
    aliases: ['sp', 'spdl'],
    description: 'Download a Spotify track as audio.',
});

module.exports.reactions = { start: '🦑' };
