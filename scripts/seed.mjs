#!/usr/bin/env node
// npm run seed → data/solo.db 를 public/js/store.js 목업으로 다시 채운다.
// 실행 중인 서버가 있어도 된다 (파일을 지우지 않고 행만 비우고 다시 넣는다).
//   node scripts/seed.mjs --snapshot   store.js 를 읽어 server/seed-data.json 사본도 새로 쓴다
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { openDb, closeDb } = require('../server/db.js');
const { reseed } = require('../server/seed.js');

openDb();
const result = await reseed({ snapshot: process.argv.includes('--snapshot') });
console.log(`[seed] ${result.source} → data/solo.db`);
if (result.warning) console.warn(`[seed] store.js 를 못 읽어 사본을 썼어요: ${result.warning}`);
console.log(result.counts);
closeDb();
