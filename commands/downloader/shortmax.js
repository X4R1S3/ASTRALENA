'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'shortmax',
    name: 'shortmax',
    aliases: ['smax'],
    description: 'Download a ShortMax short-drama episode.',
});

module.exports.reactions = { start: '🦎' };
