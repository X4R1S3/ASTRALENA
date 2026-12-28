'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'audiomack',
    name: 'audiomack',
    aliases: ['amack', 'audiomackdl'],
    description: 'Download an Audiomack track as audio.',
});

module.exports.reactions = { start: '🦊' };
