const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {execFile} = require('node:child_process');
const {unpackParts} = require('./scripts/unpack-parts.cjs');
const {getTracks} = require('./scripts/list-tracks.cjs');
const root = __dirname;
const bundled = unpackParts(root);
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mp3':'audio/mpeg'};

const server = http.createServer((req,res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/tracks.json') {
      res.writeHead(200, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
      return res.end(JSON.stringify(getTracks(root, bundled)));
    }
    const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    const relative = path.relative(root, file);
    if (relative.startsWith('..') || path.isAbsolute(relative) || !types[path.extname(file).toLowerCase()] || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404); return res.end();
    }
    const size = fs.statSync(file).size;
    const headers = {'Content-Type':types[path.extname(file).toLowerCase()], 'Accept-Ranges':'bytes'};
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
    if (range) {
      const start = Number(range[1]), end = Math.min(range[2] ? Number(range[2]) : size-1, size-1);
      if (start > end || start >= size) { res.writeHead(416, {'Content-Range':'bytes */'+size}); return res.end(); }
      res.writeHead(206, {...headers,'Content-Range':'bytes '+start+'-'+end+'/'+size,'Content-Length':end-start+1});
      return fs.createReadStream(file,{start,end}).pipe(res);
    }
    res.writeHead(200, {...headers,'Content-Length':size});
    fs.createReadStream(file).pipe(res);
  } catch { res.writeHead(400); res.end(); }
});
const portOption = process.argv.find(arg => arg.startsWith('--port='));
const port = portOption ? Number(portOption.slice(7)) : 8765;
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('ポート番号が不正です');
server.listen(port, '127.0.0.1', () => {
  const address = 'http://127.0.0.1:' + port + '/';
  console.log('Groove Library: '+address+'  (Ctrl+C で終了)');
  if (process.platform === 'win32' && !process.argv.includes('--no-browser')) execFile('cmd.exe', ['/c','start','',address]);
});
