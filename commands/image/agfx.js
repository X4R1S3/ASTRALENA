'use strict';

const { makeAnimeGfxCommand } = require('../../lib/animeGfx');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makeAnimeGfxCommand({ n: 1, name: 'agfx', aliases: ['agfx1', 'animegfx'] });

module.exports.reactions = { start: '🍕' };
