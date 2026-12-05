// Tiny static server for the exported website, used by the viewport tests (no extra packages).
// Serves <dir> under <base> (e.g. /Designer-Wife) and falls back to index.html like GitHub Pages' 404.html.
// Usage: node scripts/serve-web.mjs <dir> <base> <port>
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const [dir = 'dist', base = '/Designer-Wife', port = '4173'] = process.argv.slice(2);
const root = resolve(dir);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.css': 'text/css',
};

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  if (!path.startsWith(base)) {
    res.writeHead(302, { location: `${base}/` }).end();
    return;
  }
  const file = normalize(join(root, path.slice(base.length) || '/'));
  if (!file.startsWith(root)) return res.writeHead(403).end();
  let target = file;
  try {
    if ((await stat(target)).isDirectory()) target = join(target, 'index.html');
  } catch {
    target = join(root, 'index.html');
  }
  try {
    const body = await readFile(target);
    res.writeHead(200, { 'content-type': types[extname(target)] ?? 'application/octet-stream' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(Number(port), () => console.log(`Serving ${root} at http://localhost:${port}${base}/`));
