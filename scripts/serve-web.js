#!/usr/bin/env node
// Serves a web export like GitHub Pages does: files under a base path, unknown paths → index.html.
//   node scripts/serve-web.js <dist dir> <base path> <port>
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const [dir = 'dist', base = '/Designer-Wife', port = '8080'] = process.argv.slice(2);
const root = path.resolve(dir);
const types = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };

http
  .createServer((req, res) => {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (!p.startsWith(base)) {
      res.writeHead(302, { Location: base + '/' });
      return res.end();
    }
    let file = path.join(root, p.slice(base.length));
    if (!file.startsWith(root)) {
      res.writeHead(403);
      return res.end();
    }
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      const idx = path.join(file, 'index.html');
      file = fs.existsSync(idx) ? idx : path.join(root, 'index.html');
    }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  })
  .listen(Number(port), () => console.log(`Serving ${root} at http://localhost:${port}${base}/`));
