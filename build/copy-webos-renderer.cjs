// The modern renderer is produced by the companion webOS build. Pin its bytes
// so a desktop rebuild also works offline, without a sibling checkout.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const source = path.join(__dirname, 'webos-renderer.js');
const renderer = fs.readFileSync(source);
const hash = crypto.createHash('sha256').update(renderer).digest('hex');
if (hash !== 'c96f42b9d85f48f618aadbc73568836c88474db71b334a0357e1aad199c73874')
    throw Error('Unexpected webOS renderer. See STEAM_DECK.md for the pinned source.');
fs.copyFileSync(source, path.join(__dirname, '../renderers/main/userScript.js'));
