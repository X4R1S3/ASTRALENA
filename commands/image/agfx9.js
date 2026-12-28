'use strict';

const { makeAnimeGfxCommand } = require('../../lib/animeGfx');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makeAnimeGfxCommand({ n: 9, name: 'agfx9', aliases: [] });

module.exports.reactions = { start: '☕' };
