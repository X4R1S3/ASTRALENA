'use strict';

const { makePlatformCommand } = require('../../lib/socialdl');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makePlatformCommand({
    platform: 'rednote',
    name: 'rednote',
    aliases: ['xhs', 'xiaohongshu', 'rednotedl'],
    description: 'Download a RedNote (Xiaohongshu) video or photo post.',
});

module.exports.reactions = { start: '🐞' };
