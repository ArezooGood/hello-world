// Production server: serves the built app from dist/ and the /api/session endpoint.
// Usage: npm run build && npm start
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sessionHandler } from './server/realtime.js';
import { keyHandler } from './server/keyApi.js';
import { readKey } from './server/keystore.js';

try {
  process.loadEnvFile();
} catch {}

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const port = Number(process.env.PORT) || 3000;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.json': 'application/json',
};

const api = sessionHandler(() => ({
  apiKey: readKey().key,
  model: process.env.OPENAI_REALTIME_MODEL,
}));

const keys = keyHandler();

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/session') return api(req, res);
    if (url.pathname === '/api/key') return keys(req, res);

    let file = path.join(dist, decodeURIComponent(url.pathname));
    if (!file.startsWith(dist)) {
      res.statusCode = 403;
      return res.end();
    }
    try {
      if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
    } catch {
      file = path.join(dist, 'index.html');
    }
    try {
      const body = await readFile(file);
      res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
      res.end(body);
    } catch {
      res.statusCode = 404;
      res.end('Not found. Run "npm run build" first.');
    }
  })
  .listen(port, () => console.log(`Abby is waiting at http://localhost:${port}`));
