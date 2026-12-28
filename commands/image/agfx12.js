'use strict';

const { makeAnimeGfxCommand } = require('../../lib/animeGfx');
const { CAPTION } = require('../../lib/captionEngine'); // standard caption: lib/captionEngine.js

module.exports = makeAnimeGfxCommand({ n: 12, name: 'agfx12', aliases: [] });

module.exports.reactions = { start: '🌭' };
