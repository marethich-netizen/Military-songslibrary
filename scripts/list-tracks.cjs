const fs = require('node:fs');
const path = require('node:path');

function getTracks(root, bundled) {
  const music = path.join(root, 'music');
  const cache = path.join(music, '_bundled');
  function looseFiles(dir) {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir, {withFileTypes:true}).flatMap(entry => {
      const file = path.join(dir, entry.name);
      if (file === cache) return [];
      if (entry.isDirectory()) return looseFiles(file);
      return entry.isFile() && path.extname(file).toLowerCase() === '.mp3' ? [file] : [];
    });
  }
  return [...looseFiles(music), ...bundled].sort().map(file => ({
    title:path.parse(file).name,
    url:path.relative(root,file).split(path.sep).map(encodeURIComponent).join('/'),
    size:fs.statSync(file).size
  }));
}

module.exports = {getTracks};
