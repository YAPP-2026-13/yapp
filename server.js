// SOLO EXCHANGE 개발 서버: public/ 정적 파일 + SQLite REST API (/api/*).
// 화면은 지금처럼 localStorage 로도 돌고, 서버 연결은 선택이다 (public/js/api.js, docs/API.md).
const express = require('express');
const fs = require('fs');
const path = require('path');
const { openDb } = require('./server/db');
const { errorHandler, countRows } = require('./server/util');
const seed = require('./server/seed');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');

// 여러 워커가 파일을 계속 고치므로 브라우저 캐시를 끈다.
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// 선택 CSS(codex.css, antigravity.css)는 아직 없을 수 있다. 없으면 빈 CSS로 답해 404 콘솔 오류를 막는다.
app.get(['/css/codex.css', '/css/antigravity.css'], (req, res) => {
  const file = path.join(PUBLIC, req.path);
  res.type('text/css');
  if (fs.existsSync(file)) return res.sendFile(file);
  res.send('/* 아직 없음 */\n');
});

app.use(express.static(PUBLIC));

// ── API ─────────────────────────────────────────────────────
openDb();
app.use('/api', express.json({ limit: '256kb' }));

// AI 자리 (나중에 API 키 연결). 지금은 public/js/ai.js가 규칙 기반 흉내로 답한다.
// ANTHROPIC_API_KEY가 없으면 501. 키가 있어도 아직 구현 전이라 501.
const AI_FUNCS = new Set(['draftPost', 'suggestExtra', 'matchScore', 'suggestStandby']);
app.post('/api/ai/:fn', (req, res) => {
  const { fn } = req.params;
  if (!AI_FUNCS.has(fn)) return res.status(404).json({ error: 'unknown_ai_function', fn });
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(501).json({ error: 'ai_not_configured', fn, message: 'ANTHROPIC_API_KEY가 없어 AI API를 쓸 수 없어요. 지금은 시뮬레이션(ai.mode = "mock")을 쓰세요.' });
  }
  return res.status(501).json({ error: 'ai_not_implemented', fn, message: 'AI API 연결은 아직 구현 전이에요.' });
});

app.use('/api', require('./server/routes/requests'));
app.use('/api', require('./server/routes/applications'));
app.use('/api', require('./server/routes/owner'));
app.use('/api', require('./server/routes/deals'));
app.use('/api', require('./server/routes/market-side'));
app.use('/api', require('./server/routes/state').router);
app.use('/api', require('./server/routes/yapp')); // 팀원 프런트 임시 연결 (integrations/yapp/README.md)
app.use('/api', (req, res) => res.status(404).json({ error: 'unknown_endpoint', path: req.originalUrl }));
app.use('/api', errorHandler);

app.get('/favicon.ico', (req, res) => res.status(204).end());

(async () => {
  // DB 가 비어 있으면 store.js 목업으로 한 번 채운다 (npm run seed 로 언제든 다시 채울 수 있다)
  if (countRows('requests') === 0) {
    const r = await seed.reseed();
    console.log(`[seed] 빈 DB 를 ${r.source} 목업으로 채움`, r.counts);
  } else {
    await seed.warmDefaults();
  }
  app.listen(PORT, () => {
    console.log(`SOLO EXCHANGE → http://localhost:${PORT}  (API: /api/health, /api/state)`);
  });
})();
