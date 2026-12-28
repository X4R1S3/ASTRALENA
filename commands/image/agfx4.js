'use strict';

const { makeAnimeGfxCommand } = require('../../lib/animeGfx');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makeAnimeGfxCommand({ n: 4, name: 'agfx4', aliases: [] });

module.exports.reactions = { start: '🍰' };
