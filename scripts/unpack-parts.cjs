// Expand the ZIP packs into generated folders for the local Node server.
const fs = require('node:fs');
const path = require('node:path');
const {inflateRawSync} = require('node:zlib');

function unpackParts(root) {
  const parts = path.join(root, 'music-parts');
  const files = [];
  if (!fs.existsSync(parts)) return files;
  for (const name of fs.readdirSync(parts).filter(n => n.toLowerCase().endsWith('.zip')).sort()) {
    const zip = fs.readFileSync(path.join(parts, name));
    let end = zip.length - 22;
    const earliest = Math.max(0, end - 65535);
    while (end >= earliest && zip.readUInt32LE(end) !== 0x06054b50) end--;
    if (end < earliest) throw new Error('ZIP の目録を読み込めません: ' + name);
    const count = zip.readUInt16LE(end + 10);
    let pos = zip.readUInt32LE(end + 16);
    const folder = path.resolve(root, 'music', '_bundled', path.parse(name).name);
    for (let i = 0; i < count; i++) {
      if (zip.readUInt32LE(pos) !== 0x02014b50) throw new Error('ZIP の目録が不正です: ' + name);
      const method = zip.readUInt16LE(pos + 10);
      const compressed = zip.readUInt32LE(pos + 20);
      const length = zip.readUInt32LE(pos + 24);
      const nameLength = zip.readUInt16LE(pos + 28);
      const extraLength = zip.readUInt16LE(pos + 30);
      const commentLength = zip.readUInt16LE(pos + 32);
      const local = zip.readUInt32LE(pos + 42);
      const entry = zip.subarray(pos + 46, pos + 46 + nameLength).toString('utf8');
      pos += 46 + nameLength + extraLength + commentLength;
      if (!entry.toLowerCase().endsWith('.mp3')) continue;
      const target = path.resolve(folder, entry);
      const relative = path.relative(folder, target);
      if (entry.includes('\\') || relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative)) {
        throw new Error('MP3 の保存先が不正です: ' + entry);
      }
      if (zip.readUInt32LE(local) !== 0x04034b50) throw new Error('ZIP の項目を読み込めません: ' + entry);
      const start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
      const data = zip.subarray(start, start + compressed);
      const decoded = method === 0 ? data : method === 8 ? inflateRawSync(data) : null;
      if (!decoded || decoded.length !== length) throw new Error('ZIP の項目を展開できません: ' + entry);
      fs.mkdirSync(path.dirname(target), {recursive:true});
      fs.writeFileSync(target, decoded);
      files.push(target);
    }
  }
  return files;
}

module.exports = {unpackParts};
