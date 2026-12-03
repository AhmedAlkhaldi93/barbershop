// Runs the website and the API on your own computer: npm run dev
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import api from './api/index.js';

const root = fileURLToPath(new URL('./public', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const port = process.env.PORT || 3000;

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://local');
  if (pathname === '/api') return api(req, res);
  try {
    if (pathname === '/admin') { res.writeHead(302, { Location: '/admin/' }); return res.end(); }
    let file = join(root, normalize(decodeURIComponent(pathname)));
    if (file !== root && !file.startsWith(root + sep)) throw new Error('outside');
    if (pathname.endsWith('/')) file = join(file, 'index.html');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}   (admin: http://localhost:${port}/admin/)`));
