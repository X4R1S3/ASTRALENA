'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'goodshort',
    name: 'goodshort',
    aliases: ['gshort'],
    description: 'Download a GoodShort short-drama episode.',
});

module.exports.reactions = { start: '🦄' };
