// SOLO EXCHANGE 개발 서버: public/ 정적 파일만 내보낸다 (서버 저장 없음).
const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');

// 세 워커가 파일을 계속 고치므로 브라우저 캐시를 끈다.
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

app.get('/favicon.ico', (req, res) => res.status(204).end());

app.listen(PORT, () => {
  console.log(`SOLO EXCHANGE → http://localhost:${PORT}`);
});
