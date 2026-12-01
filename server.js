// 로컬/일반 서버용: 정적 파일 + /api 프록시 (의존성 없음, Node 18+)
// 실행: node server.js  (같은 폴더 .env의 SERVICE_KEY, KAKAO_JS_KEY 사용)
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApi, ApiError } from './api-core.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC = join(ROOT, 'public');

// .env 로드 (이미 설정된 환경변수가 우선)
const envPath = join(ROOT, '.env');
if (existsSync(envPath)) {
  for (const line of readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

const PORT = Number(process.env.PORT) || 8787;
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

function sendJson(res, status, obj) {
  res.writeHead(status, { 'Content-Type': MIME['.json'], 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  try {
    if (url.pathname === '/config.js') {
      const cfg = { kakaoKey: process.env.KAKAO_JS_KEY || '' };
      res.writeHead(200, { 'Content-Type': MIME['.js'], 'Cache-Control': 'no-store' });
      return res.end(`window.ELNAVI_CONFIG=${JSON.stringify(cfg)};`);
    }
    if (url.pathname.startsWith('/api/')) {
      const data = await handleApi(url.pathname, url.searchParams, process.env.SERVICE_KEY);
      return sendJson(res, 200, data);
    }
    let rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    if (rel.endsWith('/')) rel += 'index.html';
    let file = join(PUBLIC, rel);
    if (!file.startsWith(PUBLIC)) return sendJson(res, 403, { error: 'forbidden' });
    try {
      if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    } catch {
      file = join(PUBLIC, 'index.html'); // SPA fallback
    }
    const buf = await readFile(file);
    res.writeHead(200, { 'Content-Type': MIME[extname(file)] || 'application/octet-stream' });
    res.end(buf);
  } catch (err) {
    const status = err instanceof ApiError ? err.status : 500;
    sendJson(res, status, { error: err.message || '서버 오류', code: err.code });
  }
});

server.listen(PORT, () => {
  console.log(`Elmotion Find → http://localhost:${PORT}`);
  if (!process.env.SERVICE_KEY) console.warn('⚠ SERVICE_KEY가 없습니다. .env를 확인하세요.');
});
