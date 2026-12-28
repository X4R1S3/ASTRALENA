'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'dramabox',
    name: 'dramabox',
    aliases: ['dramaboxdl'],
    description: 'Download a DramaBox short-drama episode.',
});

module.exports.reactions = { start: '🐨' };
