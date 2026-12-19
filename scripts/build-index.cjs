// Build the same playable files and track list used by GitHub Pages.
const fs = require('node:fs');
const path = require('node:path');
const {unpackParts} = require('./unpack-parts.cjs');
const {getTracks} = require('./list-tracks.cjs');
const root = path.resolve(__dirname, '..');
const tracks = getTracks(root, unpackParts(root));
fs.writeFileSync(path.join(root, 'tracks.json'), JSON.stringify(tracks, null, 2) + '\n', 'utf8');
console.log('Built ' + tracks.length + ' tracks.');
