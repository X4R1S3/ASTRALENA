'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'threads',
    name: 'threads',
    aliases: ['threadsdl'],
    description: 'Download a Threads video or photo post.',
});

module.exports.reactions = { start: '🦀' };
