// 팀원 프런트(이 폴더의 index.html·app.js·data.js·styles.css)를 루트(/)로 내보내고 /api/* 는 SOLO 서버로 넘기는 작은 서버.
// 리버스 프록시(nginx·Caddy 등)를 따로 쓰면 이 파일은 필요 없다 (README.md 참고).
//   YAPP_PORT=8080 API_ORIGIN=http://127.0.0.1:3000 node integrations/yapp/serve.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.YAPP_PORT) || 8080;
const API = new URL(process.env.API_ORIGIN || 'http://127.0.0.1:3000');
const FILES = { '/': 'index.html', '/index.html': 'index.html', '/app.js': 'app.js', '/data.js': 'data.js', '/styles.css': 'styles.css' };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    const up = http.request({ host: API.hostname, port: API.port || 80, method: req.method, path: req.url, headers: { ...req.headers, host: API.host } }, (r) => {
      res.writeHead(r.statusCode, r.headers);
      r.pipe(res);
    });
    up.on('error', () => { res.writeHead(502, { 'Content-Type': 'application/json' }); res.end('{"error":"api_unreachable"}'); });
    return req.pipe(up);
  }
  const name = FILES[url.pathname];
  if (!name) { res.writeHead(url.pathname === '/favicon.ico' ? 204 : 404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(name)], 'Cache-Control': 'no-store' });
  fs.createReadStream(path.join(DIR, name)).pipe(res);
}).listen(PORT, () => console.log(`yapp 프런트 → http://localhost:${PORT}  (/api → ${API.origin})`));
