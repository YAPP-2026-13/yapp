# SOLO EXCHANGE · 크리스마스 노동거래소

크리스마스에 꼭 쉬고 싶은 사람의 근무를, 그날 시간이 비는 솔로가 대신 서고 추가 보상을 받는 대타 경매 해커톤 프로토타입이다. 기본 급여는 사장님이 주는 그대로이고, 경매는 요청자가 얹는 추가 보상에만 붙는다.

- 공유 데모: https://share.orca.dev/a/LBTpLNVm-wXG
- 5분 시연 대본: [docs/DEMO.md](docs/DEMO.md)

## 실행

필요: Node.js 24 이상(서버가 내장 `node:sqlite`를 쓴다. 네이티브 빌드는 없다).

```bash
npm install          # 처음 한 번. 의존성은 express 하나
npm start            # http://localhost:3000/#/start  (포트 바꾸기: PORT=3101 npm start)
```

| 할 일 | 명령 · 주소 |
| --- | --- |
| 시작 화면(역할 고르기) | `http://localhost:3000/#/start` → `대타 구해요`(요청자) · `대타 할게요`(근무자) · `사장님`(사업주) |
| 기본 모드 | 브라우저 저장(localStorage) 목업. 서버의 `/api`를 쓰지 않는다. 초기화는 `#/start`의 `목업 데이터 초기화` |
| 서버 모드(SQLite) | `http://localhost:3000/?server=1#/start` — 주소에 `?server=1`이 있을 때만 켜진다. 데이터는 `data/solo.db` |
| DB 다시 채우기 | `npm run seed` — `data/solo.db`를 `public/js/store.js` 목업으로 다시 채운다(서버가 켜져 있어도 된다). DB가 비어 있으면 `npm start`가 알아서 채운다 |
| DB 파일 바꾸기 | `SOLO_DB=경로 npm start` |
| API 점검 | `npm run smoke:api` |
| 파일 하나로 빌드 | `node scripts/build-single.mjs` → `dist/solo-exchange.html`(서버 없이 파일로 열린다. 빌드할 때 npx로 esbuild를 받는다) |

## 화면 목록

서버를 켠 뒤 주소 뒤에 해시를 붙여 연다(예: `http://localhost:3000/#/s01`). 아래 탭은 홈 · 채팅 · 내 거래 · 마이다.

| ID | 화면 | 주소 | 파일 |
| --- | --- | --- | --- |
| start | 시작하기(역할 고르기·목업 초기화) | `#/start` | [start.js](public/js/screens/start.js) |
| S01 | 홈(대타 구해요 / 일할 수 있어요) | `#/s01` | [s01.js](public/js/screens/s01.js) |
| S02 | 필터 | `#/s02` | [s02.js](public/js/screens/s02.js) |
| S03 | 대타 상세 | `#/s03?id=r1` | [s03.js](public/js/screens/s03.js) |
| S04 | 대타 등록(경매 등록) | `#/s04` | [s04.js](public/js/screens/s04.js) |
| S05 | 근무 가능 시간 등록 | `#/s05` | [s05.js](public/js/screens/s05.js) |
| S06 | 보상 제안하기(지원) | `#/s06?id=r5` | [s06.js](public/js/screens/s06.js) |
| S07 | 지원자 목록 | `#/s07?id=r1` | [s07.js](public/js/screens/s07.js) |
| S08 | 지원자 상세 · 보상 협상(요청자) | `#/s08?id=a1` | [s08.js](public/js/screens/s08.js) |
| S09 | 사장님 승인 요청(링크 공유) | `#/s09?id=r1` | [s09.js](public/js/screens/s09.js) |
| S10 | 사장님 승인(코드 1225) | `#/s10?token=own-r1` | [s10.js](public/js/screens/s10.js) |
| S11 | 최종 선택 | `#/s11?id=r1` | [s11.js](public/js/screens/s11.js) |
| S12 | 거래 확정(예치) | `#/s12?id=r1` | [s12.js](public/js/screens/s12.js) |
| S13 | 내 거래 | `#/s13` | [s13.js](public/js/screens/s13.js) |
| S14 | 근무자 상세 | `#/s14?id=w1` | [s14.js](public/js/screens/s14.js) |
| S15 | 근무 제안 | `#/s15?id=w1` | [s15.js](public/js/screens/s15.js) |
| S16 | 대기 시간 등록 | `#/s16` | [s16.js](public/js/screens/s16.js) |
| S17 | 대기 계약 제안 | `#/s17?standbyId=sb1` | [s17.js](public/js/screens/s17.js) |
| S18 | 받은 대기 제안 | `#/s18` | [s18.js](public/js/screens/s18.js) |
| S19 | 긴급 요청 | `#/s19` | [s19.js](public/js/screens/s19.js) |
| S20 | 긴급 호출 | `#/s20?id=e1` | [s20.js](public/js/screens/s20.js) |
| S21 | 근무 인증 | `#/s21` | [s21.js](public/js/screens/s21.js) |
| S22 | 정산 내역 | `#/s22` | [s22.js](public/js/screens/s22.js) |
| S23 | 사업주 대시보드 | `#/s23` | [s23.js](public/js/screens/s23.js) |
| S24 | 마이페이지 | `#/s24` | [s24.js](public/js/screens/s24.js) |
| S25 | 노동 시세판 | `#/s25` | [s25.js](public/js/screens/s25.js) |
| A05 | 보상 협상(근무자) | `#/a05w?id=r3` | [a05w.js](public/js/screens/a05w.js) |
| A06 | 최종 확인(근무자 동의) | `#/a06?id=r3` | [a06.js](public/js/screens/a06.js) |
| A07 | 경매 결과(a 낙찰 · b 유찰 · c 만료 · d 낙찰 실패) | `#/a07?v=a&id=r1` | [a07.js](public/js/screens/a07.js) |

채팅(`#/c01`, `#/c02`)은 준비 중 화면이다. 화면 묶음과 역할은 [docs/PRD.md](docs/PRD.md)를 따른다.

## 문서

| 문서 | 내용 |
| --- | --- |
| [docs/PRD.md](docs/PRD.md) | 제품 요구사항(기준 문서) |
| [docs/API.md](docs/API.md) | SQLite 백엔드 API: 표, 엔드포인트, 서버 쪽 규칙, `?server=1` 전환 |
| [docs/prior-art/PRIOR_ART.pdf](docs/prior-art/PRIOR_ART.pdf) | 선행기술·경쟁 서비스 조사와 차별점(원문 [docs/PRIOR_ART.md](docs/PRIOR_ART.md)) |
| [docs/PAPERS.md](docs/PAPERS.md) | 관련 학술 논문(초록과 해석은 [docs/PAPERS_ABSTRACTS.md](docs/PAPERS_ABSTRACTS.md)) |
| [docs/DEMO.md](docs/DEMO.md) | 5분 시연 대본 |
| [docs/BUSINESS.md](docs/BUSINESS.md) | 사업 모델 |
| [docs/JUDGING.md](docs/JUDGING.md) | 심사 기준별 답변 |
| [docs/AI_USAGE.md](docs/AI_USAGE.md) | AI 활용 기록 |
| [docs/CONTRACT.md](docs/CONTRACT.md) | 화면 작업 분담 계약(에이전트 3명) |
| [integrations/yapp/README.md](integrations/yapp/README.md) | 팀원 프런트를 이 SQLite 서버에 붙이는 어댑터(임시) |

## 폴더

```
server.js            Express: public/ 정적 파일 + /api/*
server/              SQLite 스키마·라우트·시드 (node:sqlite)
public/              화면(바닐라 ES 모듈, 해시 라우터)
  js/app.js          라우터 · 상단 바 · 아래 탭
  js/store.js        목업 상태(localStorage)와 서버 모드 어댑터
  js/screens/        화면 하나당 파일 하나
scripts/             seed · smoke-api · build-single
docs/                기획·조사·시연 문서
integrations/yapp/   팀원 프런트 어댑터
```

앱 안의 'AI 추천'은 모두 규칙 기반 시뮬레이션이고 화면에도 그렇게 적혀 있다. 결제·예치는 모의 기능이다.
