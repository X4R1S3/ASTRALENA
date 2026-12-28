'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'dramafren',
    name: 'dramafren',
    aliases: ['dfren'],
    description: 'Download a DramaFren short-drama episode.',
});

module.exports.reactions = { start: '🐯' };
