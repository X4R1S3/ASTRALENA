'use strict';

const { makeAnimeGfxCommand } = require('../../lib/animeGfx');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makeAnimeGfxCommand({ n: 6, name: 'agfx6', aliases: [] });

module.exports.reactions = { start: '🍪' };
