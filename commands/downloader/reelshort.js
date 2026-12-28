'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'reelshort',
    name: 'reelshort',
    aliases: ['rshort'],
    description: 'Download a ReelShort short-drama episode.',
});

module.exports.reactions = { start: '🐢' };
