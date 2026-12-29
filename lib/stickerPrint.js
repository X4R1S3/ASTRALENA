// Recognises a muted sticker even after it is re-saved or re-packed.
const sharp = require('sharp');

async function stickerPrint(buffer) {
    const pixels = await sharp(buffer, { pages: 1 })
        .flatten({ background: '#808080' })
        .resize(16, 16, { fit: 'fill' })
        .removeAlpha()
        .raw()
        .toBuffer();
    return `v:${pixels.toString('base64')}`;
}

function samePrint(a, b) {
    const x = Buffer.from(a.slice(2), 'base64');
    const y = Buffer.from(b.slice(2), 'base64');
    if (!x.length || x.length !== y.length) return false;
    let total = 0;
    for (let i = 0; i < x.length; i++) total += Math.abs(x[i] - y[i]);
    return total / x.length < 6;
}

module.exports = { stickerPrint, samePrint };
