'use strict';

/**
 * WhatsApp-safe command reaction emojis.
 *
 * These are ordinary Unicode emoji rather than enclosed letters, dingbats, or
 * text-only symbols. WhatsApp renders them as normal emoji reactions on current
 * Android, iOS, and Web clients. The allocator uses a separate sequence per
 * category, so every command in a category receives its own symbol while the
 * same palette can safely support newly installed plugin categories too.
 */
const WHATSAPP_EMOJIS = Object.freeze([
  '😀', '😃', '😄', '😁', '😆', '😅', '😂', '🙂', '🙃', '😉',
  '😊', '😎', '🤓', '🧐', '🤩', '😍', '🥰', '😋', '😜', '🤪',
  '🤔', '🤗', '🤭', '🤫', '🤠', '😇', '🥳', '😴', '🤯', '😱',
  '😤', '😡', '🤬', '😈', '👻', '💀', '☠️', '🤖', '👽', '👾',
  '🎃', '😺', '😸', '😹', '😻', '😼', '😽', '🙀', '😿', '😾',
  '🙈', '🙉', '🙊', '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻',
  '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🦄', '🐔',
  '🐧', '🐦', '🐤', '🦋', '🐝', '🐞', '🐢', '🐍', '🦎', '🐙',
  '🦑', '🦀', '🐠', '🐟', '🐬', '🐳', '🐊', '🐘', '🦒', '🦓',
  '🦍', '🦏', '🐪', '🐫', '🦘', '🐃', '🐎', '🐕', '🐈', '🐓',
  '🦃', '🕊️', '🐇', '🐿️', '🌸', '🌹', '🌻', '🌞', '⭐', '🌟',
  '✨', '🔥', '💧', '🌈', '☀️', '🌙', '⚡', '❄️', '🍏', '🍎',
  '🍊', '🍋', '🍉', '🍇', '🍓', '🥝', '🍒', '🍑', '🥭', '🍍',
  '🥥', '🥑', '🍕', '🍔', '🍟', '🌭', '🍿', '🧁', '🍰', '🍩',
  '🍪', '🍫', '🍭', '☕', '🥤', '⚽', '🏀', '🏈', '⚾', '🎾',
  '🏐', '🏆', '🎯', '🎮', '🕹️', '🎲', '♟️', '🎵', '🎶', '🎤',
  '🎧', '🎬', '📷', '📚', '✏️', '📝', '🔍', '💡', '🔑', '🔒',
  '🛠️', '⚙️', '📦', '🚀', '✈️', '🚗', '🚲', '🏠', '💰', '💎',
  '🎁', '🛒', '🧰', '✅', '❌', '❗', '❓', '👍', '👎', '👋',
  '🙏', '💪', '👀', '❤️', '💙', '💜', '💚', '🧡', '🖤', '🤍',
]);

// Stable offsets keep neighboring categories visually distinct without using
// a second emoji family that might render as a text glyph on some clients.
const CATEGORY_OFFSETS = Object.freeze({
  admin: 0, ai: 37, bot: 74, business: 111, document: 148, downloader: 185,
  economy: 22, fun: 59, games: 96, general: 133, group: 170, gta: 18,
  image: 55, media: 92, 'media editor': 129, owner: 166, search: 15,
  tools: 52, utils: 89, 'visual games': 126, plugin: 163,
});

function categoryOffset(category) {
  const key = String(category || 'plugin').toLowerCase();
  if (Object.prototype.hasOwnProperty.call(CATEGORY_OFFSETS, key)) return CATEGORY_OFFSETS[key];
  let hash = 0;
  for (const char of key) hash = (hash * 31 + char.codePointAt(0)) % WHATSAPP_EMOJIS.length;
  return hash;
}

/** Create a fresh allocator for one command-loader pass. */
function createReactionAllocator() {
  const counters = new Map();
  return function reactionFor(command) {
    const category = String(command?.category || 'plugin').toLowerCase();
    const next = counters.get(category) || 0;
    counters.set(category, next + 1);
    return WHATSAPP_EMOJIS[(categoryOffset(category) + next) % WHATSAPP_EMOJIS.length];
  };
}

function isWhatsAppEmoji(value) {
  return typeof value === 'string' && value.length > 0 && WHATSAPP_EMOJIS.includes(value);
}

module.exports = { WHATSAPP_EMOJIS, createReactionAllocator, isWhatsAppEmoji };
