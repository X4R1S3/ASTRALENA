'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'flextv',
    name: 'flextv',
    aliases: ['flex'],
    description: 'Download a FlexTV short-drama episode.',
});

module.exports.reactions = { start: '🐮' };
