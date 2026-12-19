# SOLO EXCHANGE 백엔드 API (SQLite)

해커톤 프로토타입용 백엔드다. Node 24 내장 `node:sqlite`(DatabaseSync)를 써서 네이티브 빌드가 필요 없다. 서버는 Express 하나로, `public/` 정적 파일과 `/api/*`를 같이 내보낸다.

- 화면은 지금처럼 **localStorage만으로도 돈다**. 서버 연결은 선택이다(아래 "store.js 서버 모드").
- 정적 공개 링크(`dist/solo-exchange.html`)는 서버 없이 지금과 똑같이 돈다. CSP가 `connect-src 'none'`이라 요청을 보낼 수도 없다.
- 실제 결제·로그인은 없다. 예치(escrow)는 모의이고, 사용자 구분은 `X-User-Id` 헤더 이름표로만 한다.

## 실행

```sh
npm install
npm run seed                 # data/solo.db 를 public/js/store.js 목업으로 (다시) 채움. 서버가 돌고 있어도 됨
npm start                    # http://localhost:3000  (3000 이 쓰이면 PORT=3100 npm start)
BASE=http://localhost:3100 npm run smoke:api    # 요청자 흐름 전 구간 스모크 (78개 확인)
node scripts/smoke-api.mjs --spawn              # 서버를 따로 띄워 data/smoke.db 로 확인 (시연 DB 안 건드림)
```

- DB 파일은 `data/solo.db`이고, `data/`는 `.gitignore`에 들어 있다. `SOLO_DB=경로`로 바꿀 수 있다.
- 서버를 켤 때 DB가 비어 있으면 store.js 목업으로 한 번 채운다.
- 시드는 `public/js/store.js`를 Node에서 그대로 불러 `store.reset()` 값을 쓴다. 그래서 프론트 목업을 고치면 `npm run seed`만 다시 하면 된다. 불러오기에 실패하면 `server/seed-data.json` 사본을 쓴다(`node scripts/seed.mjs --snapshot`으로 새로 씀).
- 시연용 초기화는 `POST /api/admin/reset`이다.
- 스모크를 실행 중인 시연 DB에 돌리면 `smk-…` 요청이 목록에 남는다. 끝나면 `npm run seed`로 되돌린다.
- 시연 시계는 `SOLO_NOW='2026-12-24T19:00' npm start`처럼 준다. 그러면 모집 마감·확정 기한 판단을 그 시각으로 한다.

## 파일

| 파일 | 내용 |
|---|---|
| `server.js` | Express: 정적 파일, `/api/*` 라우트 연결, AI 501 |
| `server/schema.sql` | 표 12개 |
| `server/db.js` | 연결, 행 ↔ store.js 객체 변환(열 밖 칸은 `extra` JSON) |
| `server/flow.js` | 대타 경매 규칙 전부(검증·상태 변경·알림) |
| `server/seed.js` | store.js 목업 → DB |
| `server/routes/*.js` | requests, applications, owner, deals(+market), market-side(workers·offers·standby·emergencies), state(+notifications·users·admin·health) |
| `scripts/seed.mjs`, `scripts/smoke-api.mjs` | 시드, 스모크 |
| `public/js/api.js` | 프론트용 fetch 래퍼(불러오기만 해서는 요청 없음) |

## 표

| 표 | 주요 열 |
|---|---|
| `users` | id, name, **role**(requester·worker·owner), region, categories, expYears, certs, trust, shop |
| `shops` | id, name, address, region, category, ownerId |
| `requests` | PRD 4.3 항목(shop, address, category, date, start, end, breakMin, tasks, needExp, basePay, extraPay, negotiable, deadline, notes) + 경매 필드 **maxExtra, confirmBy, instantConfirm**, status, **ownerToken**, ownerCode(1225), requesterId, sharedAt |
| `applications` | requestId, workerId, **proposedExtra**(근무자 희망), counterExtra(요청자 역제안), agreedExtra(합의), message, **ownerApproved**(null·true·false), **selected**, **agreed**, state(active·won·lost·closed_overlap) |
| `negotiations` | 협상(호가) 내역: applicationId, fromRole(requester=매수 제시 / worker=매도 희망), kind(initial·offer·counter·accept), amount, reason, at. `store.negotiationOf()`의 `history`와 같은 모양 |
| `workers` | 근무 가능 시간 등록(PRD 4.4): slots, minHours, minHourly(≥ 최저임금), mode, arriveMin, public |
| `offers` | 직접 제안: workerId, fromId, fromRole, pay(≥ 최저임금 × 시간), hours, status |
| `standby` / `standbyOffers` | 대기 가능 시간 / 사업주 대기 계약 제안(standbyPay, hourly ≥ 최저임금, callRule, status) |
| `emergencies` | 긴급 호출: shop, task, start, end, basePay(≥ 최저임금 × 시간), urgentExtra, status, workerId |
| `deals` | 거래: kind(substitute·standby·emergency), refId, workerId, requesterId, ownerId, basePay, **extraPay(체결가)**, total, startAt·endAt(겹침 검사), status(PRD 7절), **escrowStatus**(none·held·released·refunded), escrowAmount, 시각들 |
| `notifications` | to, text, at, read, kind, refId. 상태가 바뀔 때마다 한 줄씩 쌓인다 |

## 규칙 (서버에서 검사)

| 규칙 | 어디서 | 오류 |
|---|---|---|
| 기본 급여 ≥ 최저임금 10,320원 × 근무시간(휴게 빼고, 자정 넘김 처리) | 요청 등록·수정, 긴급 요청, 직접 제안, 대기 시급·희망 시급 | 400 `below_min_wage` |
| 경매 대상은 추가 보상뿐. 기본 급여는 지원자가 못 바꿈. 협상 불가 요청은 처음 추가 보상 그대로만 지원 | 지원 | 400 `not_negotiable` |
| 역제안은 요청자만, `maxExtra` 이하. 요청자가 근무자 희망 금액에 합의할 때도 `maxExtra` 이하 | 역제안·요청자 합의 | 403 / 400 `over_max_extra` |
| `maxExtra`(요청자 상한)는 요청자에게만 내보낸다 (피그마: "지원자에게 공개되지 않는 나만의 상한선") | 요청 목록·상세·`/api/state` | — |
| 예치 금액(= 낙찰 근무자의 합의 금액)은 요청자·매장 사업주·낙찰 근무자에게만. 나머지는 `deposit: { paid: true }`만 | 요청 목록·상세·`/api/state` | — |
| 모집 마감(`deadline`) 뒤에는 새 지원·보상 변경 금지 | 지원·재제안·역제안 | 409 `deadline_passed` |
| **비공개 입찰**: 지원·협상 내역은 그 요청의 요청자·매장 사업주(ownerToken+코드)와 지원한 본인만 | 지원 목록·지원서·협상 내역·`/api/state` | 403 `private_bid` |
| 사업주 승인은 ownerToken + 코드 1225. 체크한 사람 승인, `rejectAll`이면 전원 거절, 체크 안 한 사람은 그대로 대기(전에 승인했다가 이번에 뺀 사람은 대기로) — s10 규칙과 같음 | 사업주 | 403 `bad_code` |
| 근무 조건(날짜·시간·휴게·기본 급여·업무)을 바꾸면 승인이 대기로 돌아감(재승인) | 요청 수정 | — |
| **최저가 자동 낙찰 없음**: 요청자가 직접 선택. 사업주 승인(`ownerApproved === true`)된 사람만 | 선택 | 409 `not_approved` |
| 합의 추가 보상이 `maxExtra`를 넘으면 선택 불가 | 선택 | 409 `over_max_extra` |
| 확정 = 근무자 동의 + 추가 보상 예치(모의) 둘 다. 하나라도 없으면 확정 안 됨 | 동의·예치·확정 | 409 `not_agreed` / `no_escrow` / `not_selected` |
| 같은 근무자의 **시간 겹침 확정 금지**(맞닿는 18~22 / 22~02는 괜찮음). 중복 지원은 됨 | 선택·확정·대기 계약·긴급 수락 | 409 `time_conflict` |
| 근무자가 동의하면 그 근무자의 겹치는 다른 지원(확정 전)은 닫힌다(closed_overlap, a06과 같음). 그 지원이 다른 요청에서 선택된 상태였으면 그 거래는 취소(예치 환불)되고 요청은 승인 완료로 돌아간다. 닫힌 지원은 `/api/state`와 지원 목록에서 빠진다 | 동의·확정 | — |
| 확정되면 같은 요청의 나머지 지원은 종료(lost)된다. 화면이 "다른 지원자에게 확정됐어요"를 보여 주도록 `/api/state`에 남겨 둔다 | 확정 | — |
| 확정 기한(`confirmBy`)이 지나도록 확정이 안 되면 만료(expired)되고, 예치금은 환불 | 읽을 때 | — |
| 거래 상태는 confirmed → working → done → settled 순서로만. 대기 계약은 contracted → (waiting → called → accepted → moving → working →) done → settled이고, 호출이 없으면 contracted → done으로 바로 간다. 정산하면 예치금 지급(released), 취소하면 환불(refunded) | 거래 상태 | 409 `bad_transition` |
| 대기 계약 하나를 수락하면 같은 대기 등록의 나머지 제안은 자동 거절(auto_rejected) | 대기 제안 수락 | — |
| 시세(`/api/market`)는 확정·완료 거래의 집계(최근 체결가·평균)만 낸다. 개별 제안 금액은 내보내지 않는다 | 시세 | — |

오류는 `{ error: '코드', message: '한국어 설명', detail? }` 꼴로 온다. 상태 코드는 400 잘못된 값, 401 `X-User-Id` 없음, 403 권한 없음, 404 없음, 409 흐름상 안 됨이다.

## 엔드포인트

보호된 호출에는 헤더 `X-User-Id: <사용자 id>`(또는 `?as=`)가 필요하다. 사업주 링크는 `X-Owner-Code: 1225`(또는 `?code=` 또는 본문 `code`)를 쓴다.

### 상태 한 번에
| | |
|---|---|
| `GET /api/state?me=u1` | **store.js 상태 모양 그대로**(me, owner, requests, applications, workers, offers, standby, standbyOffers, emergencies, notifications, ui)에 deals, market, meta를 덧붙여 준다. applications는 내 요청에 들어온 것과 내가 낸 것만이다. 남의 요청의 ownerToken은 빠지고, 대신 각 request에 `applicantCount`가 붙는다. 확정된 거래의 예치는 `request.deposit`으로 붙는다 |
| `GET /api/health` | 표별 행 수 |
| `GET /api/me`, `GET /api/users` | 사용자 |
| `POST /api/admin/reset` | store.js 목업으로 다시 채움 |

### 대타 요청 (요청자 흐름)
| 메서드 | 경로 | 누가 | 본문·설명 |
|---|---|---|---|
| GET | `/api/requests` | 누구나 | `?region&category&urgent=1&negotiable=1&minBase&minExtra&minTotal&sort=total\|hourly\|deadline\|distance&mine=1`. 지원 금액은 없고 `applicantCount`만 있음 |
| POST | `/api/requests` | 요청자 | PRD 4.3 항목 + `maxExtra?, confirmBy?, instantConfirm?`. `negotiable`(불리언)은 필수. 201 → `ownerToken` 포함 |
| GET | `/api/requests/:id` | 누구나 | 상세 |
| PATCH | `/api/requests/:id` | 요청자 | 조건이 바뀌면 `{ reapproval: true }`가 오고 승인이 대기로 돌아감 |
| POST | `/api/requests/:id/share` | 요청자 | 승인 링크 → `{ link: '#/s10?token=…', token, code }`. 상태가 사업주 승인 대기로 바뀜 |
| POST | `/api/requests/:id/cancel` | 요청자 | 취소(예치 환불) |
| GET | `/api/requests/:id/applications` | 요청자·매장 사업주 = 전부(근무자 요약 `worker` 포함) / 근무자 = 자기 것만 | |
| POST | `/api/requests/:id/applications` | 근무자 | `{ proposedExtra, message }` 지원, 같은 사람이 다시 보내면 재제안 |
| GET | `/api/requests/:id/negotiations` | 위와 같음 | 지원서별 협상 내역 |
| POST | `/api/requests/:id/select` | 요청자 | `{ applicationId }` 승인된 사람만. 거래(deal)가 생김 |
| POST | `/api/requests/:id/deposit` | 요청자 | 추가 보상 예치(모의). 동의까지 돼 있으면 바로 확정 |
| POST | `/api/requests/:id/confirm` | 요청자 | 명시적 확정(동의·예치를 다시 검사) |
| GET | `/api/requests/:id/deal` | 당사자 | 거래 |

### 지원서 (비공개 입찰)
| 메서드 | 경로 | 누가 | |
|---|---|---|---|
| GET | `/api/applications?mine=1` / `?incoming=1` | 본인 | 내가 낸 지원 / 내 요청에 들어온 지원 |
| GET | `/api/applications/:id` | 요청자·사업주·본인 | `history`(협상 내역), `currentExtra`(= agreedExtra ?? proposedExtra) 포함 |
| PATCH | `/api/applications/:id` | 본인 | `{ proposedExtra, message }` 재제안. 이전 역제안·합의는 비워지고(auction.workerPropose), 금액이 바뀌면 승인이 대기로 돌아간다(s06) |
| POST | `/api/applications/:id/counter` | 요청자 | `{ amount, reason }` 역제안 (근무자가 받기 전까지 금액은 그대로) |
| POST | `/api/applications/:id/accept-counter` | 본인 | 요청자 제안에 합의 → `agreedExtra = proposedExtra = 역제안`(역제안이 없으면 최초 추가 보상), `counterExtra = null` (auction.workerAccept와 같음) |
| POST | `/api/applications/:id/reject-counter` | 본인 | 역제안 거절. 내 마지막 제안은 그대로 유효하고 내역에 `reject`가 남는다 (auction.workerReject) |
| POST | `/api/applications/:id/accept` | 요청자 | 근무자 희망 금액에 합의 → `agreedExtra = proposedExtra` (`maxExtra` 이하) |
| POST | `/api/applications/:id/requester-decline` | 요청자 | 이 지원자 거절 (S08 거절). `declined: true`로 표시만 하고 지원서는 남긴다 |
| POST | `/api/applications/:id/withdraw` (또는 `DELETE /api/applications/:id`) | 본인 | 지원 철회. 지원서와 내역을 지운다 (auction.workerWithdraw). 확정 뒤에는 409 |
| POST | `/api/applications/:id/decline` | 선택된 본인 | 최종 확정 거절 (a06 거절). 선택이 풀리고, 거래는 취소(예치 환불)되며, 요청은 승인 완료로 돌아간다 |
| POST | `/api/applications/:id/agree` | 선택된 본인 | 조건 동의. 예치까지 돼 있으면 바로 확정 |
| GET | `/api/applications/:id/negotiations` | 요청자·사업주·본인 | 협상 내역 |

### 사업주 승인 링크
| 메서드 | 경로 | |
|---|---|---|
| GET | `/api/owner/:token` (+ `X-Owner-Code: 1225`) | `{ request, applicants:[{ id, worker:{name, expYears, certs, categories, trust}, proposedExtra, currentExtra, message, ownerApproved, selected }], deal }` |
| POST | `/api/owner/:token/decisions` | `{ code:'1225', approve:[지원 id…], rejectAll?:bool, reviewed?:[지원 id…] }` → `{ changes, approvedCount, status }` |

### 거래·시세
| 메서드 | 경로 | |
|---|---|---|
| GET | `/api/deals`, `/api/deals/:id` | 내가 당사자인 거래 |
| POST | `/api/deals/:id/status` | `{ status: 'working' \| 'done' \| 'settled' \| 'canceled', reason? }` |
| GET | `/api/market` | `{ trades, lastTrade:{extraPay,total,category,at}, avgExtra, avgTotal, avgHourlyTotal, byCategory }`. 확정·완료 거래만 집계 |

### 근무 가능 시간·직접 제안·대기·긴급
| 메서드 | 경로 | |
|---|---|---|
| GET/POST | `/api/workers` | `?region&category&mode`. 등록할 때 `slots`(≥1개)가 필요하고 `minHourly`는 최저임금 이상 |
| GET/PATCH | `/api/workers/:id` | 비공개 프로필은 본인만 |
| GET/POST | `/api/offers` | `{ workerId, pay, hours, message }`. pay는 최저임금 × 시간 이상 |
| POST | `/api/offers/:id/accept` · `/reject` | 제안받은 근무자 |
| GET/POST | `/api/standby` | 대기 가능 시간 `{ start:'2026-12-25T10:00', end, region, arriveMin, standbyPay, hourly, maxHours }` |
| POST | `/api/standby/:id/offers` | 사업주 제안 `{ ownerShop, standbyPay, hourly, callRule }` |
| GET | `/api/standby-offers?standbyId=` | |
| POST | `/api/standby-offers/:id/accept` · `/reject` | 수락하면 나머지는 자동 거절되고 대기 계약 거래가 생김 |
| GET/POST | `/api/emergencies` | 긴급 요청. 등록하면 대기 계약 인력 먼저, 그다음 공개 근무자에게 "지금 근무 가능한가요?" 알림 |
| POST | `/api/emergencies/:id/accept` · `/confirm` | 근무자 수락 → 사업주 확정 → 거래 |

### 알림·AI
| 메서드 | 경로 | |
|---|---|---|
| GET | `/api/notifications` | 내 알림(새것 먼저) |
| POST | `/api/notifications/:id/read`, `/api/notifications/read-all` | 읽음 |
| POST | `/api/ai/:fn` | `draftPost·suggestExtra·matchScore·suggestStandby`. `ANTHROPIC_API_KEY`가 없으면 501(키는 넣지 않았음) |

## store.js 서버 모드 (12-19 연결함)

**켜는 법**: `npm run seed` → `npm start`(포트는 `PORT=3100` 등) → `http://localhost:3100/?server=1#/s01`.
`?server=1`이 주소에 있고 http(s)로 열었을 때만 켜진다. 기억하지 않으므로 파라미터 없이 열거나 dist 한 파일(file://, CSP `connect-src 'none'`)로 열면 언제나 지금 목업 그대로다.
해시 이동(`#/s07?id=...`)과 S09 승인 링크는 `?server=1`을 그대로 가지고 간다.

store.js 끝에 붙인 어댑터가 하는 일:

- `SERVER`(= `serverEnabled()`): 서버 모드 여부. 서버 모드는 localStorage 키를 `solo-exchange:server-cache`로 따로 써서 목업 저장본(`solo-exchange:v1`)을 덮지 않는다.
- 켜질 때 `/api/state`를 한 번 받고, 4초마다 다시 받는다. 탭이 숨었거나 입력 화면(s04·s05·s06·s08·s10·s11·s12·s15·s16·s17·s19·a05w·a06)이면 건너뛴다. 시각 말고 바뀐 게 없으면 다시 그리지 않는다.
- 받은 상태의 대기·대기 제안 상태 값(영어)을 화면 라벨(한국어)로 바꾼다: `available→대기 가능`, `offered→제안 접수`, `contracted→대기 계약 확정`, `pending→제안 접수`, `accepted→대기 계약 확정`, `auto_rejected→자동 거절`, `rejected→거절`. 원래 값은 `serverStatus`에 남긴다.
- `server.run(fn, onError)`: `fn(api)` 호출 → 상태 다시 받기. 실패하면 서버의 한국어 문구로 `onError`를 부르고 `null`을 돌려준다.
- `server.demoRequesterReply(app, r)`, `server.demoOwnerApprove(r, ids)`: 1인 시연 '데모:' 버튼. `api.as(id)`로 상대(요청자·사업주) 이름표를 잠깐 빌린다.
- `applicantCount(r)`: 서버 모드에선 `r.applicantCount`(서버가 셈), 목업에선 지금처럼 `applications`를 센다. S01 카드가 쓴다.
- `store.reset()`: 서버 모드면 `POST /api/admin/reset` 뒤 다시 받는다.

**서버로 연결한 화면 (12-19)**: S04 등록, S06 지원·재제안, A05W(다시 제안·수락·역제안 거절·철회·데모 3개), S07 데모 지원자 3명, S08(역제안·수락·거절·데모 근무자 수락), S09 공유, S10 사업주 승인, S11 최종 선택·데모 승인, A06(동의·거절·데모 예치), S12(예치·동의·데모 동의), S01 지원자 수. 각 화면은 `if (server.on) { server.run(...) ; return; }` 한 덩어리만 더했고 목업 코드는 그대로다.
**아직 목업 그대로인 화면**: S13 상태 진행·직접 제안 수락, A07 대타 요청 닫기, S15~S23(직접 제안·대기 계약·긴급 호출·정산·사업주 대시보드), 알림 읽음. 서버 모드에서 이 화면의 `store.set` 변경은 서버에 저장되지 않는다. 화면에는 잠깐 남아 있다가(서버 상태가 그대로면 4초 받기가 다시 그리지 않으므로), 다음에 서버 쪽이 바뀌거나 다른 서버 동작으로 상태를 새로 받을 때 사라진다. 그래서 S13 상태 버튼은 서버 모드에서 되는 것처럼 보이지만 저장되지 않는다.
A05W의 '다른 사람이 이미 선택됨' 표시(`someoneElse`)와 A07 경매 결과의 지원자 목록·수는 남의 지원서를 세므로, 서버 모드의 근무자 화면에서는 내 지원서만 보인다(비공개 입찰).

아래는 처음 설계할 때 적은 바꾸는 방법이다. 남은 화면을 연결할 때 쓴다. 원칙은 세 가지다.

1. **읽기는 `/api/state` 한 번이면 된다.** 모양이 store.js와 같아서 화면 코드는 그대로 둔다.
2. **쓰기는 화면이 `store.set(fn)`으로 직접 고치던 곳만 API 호출로 바꾼다.** 서버가 검증·알림·상태 변경을 다 하고, 끝나면 `pullState(store)`로 다시 받는다.
3. **서버 모드는 선택이다.** `api.enabled()`가 거짓이면(정적 링크, `?server=1` 없음) 지금 코드 그대로 localStorage로 돈다.

`public/js/api.js`가 내보내는 것은 아래와 같다.

- `api`: 위 엔드포인트 래퍼
- `pullState(store)`: `/api/state`로 store를 바꿈. ui와 서버에 없는 클라이언트 전용 칸은 유지하고, 시각 말고 바뀐 게 없으면 `store.set`을 부르지 않음(다시 그리지 않음)
- `act(store, fn)`: 호출 한 번 + pullState
- `startSync(store, ms)`: 다른 탭·사람이 바꾼 걸 주기적으로 받음. 바뀐 게 있을 때만 다시 그리지만, 그때는 입력 중인 폼도 다시 그려진다. 입력 화면(S04·S06 등)에서는 멈추거나 간격을 길게 잡는다
- `ApiError`: `status`, `code`, `message`를 가짐
- `serverEnabled()`: `api.enabled()`와 같음

### store.js 안에서

| store.js 함수 | 서버 모드일 때 |
|---|---|
| `load()` | 그대로 둔다(localStorage로 먼저 그림). 모듈 끝에 `if (api.enabled()) { api.setUser(state.me.id); pullState(store); startSync(store, 5000); }`를 덧붙인다 |
| `store.set(fn)` | 그대로 둔다. 화면이 서버 호출 뒤 `pullState`로 새 상태를 넣는다. `save()`가 localStorage에도 써서 새로고침해도 바로 그려진다 |
| `store.reset()` | 서버 모드면 `await api.reset(); await pullState(store);` |
| `store.notify(to, text)` | 서버 모드에선 부를 필요가 없다. 서버가 상태가 바뀔 때마다 알림 행을 만든다 |
| 역할 전환 `store.setRole(r)` | 그대로. 사용자 id는 `api.setUser(state.me.id)` 하나로 쓴다. 사업주 화면은 토큰과 코드로 부른다 |
| `myEarnings`, `dealStage`, `extraOf`, `negotiationOf` | 그대로. 서버가 `applications[].history`(협상 내역), `agreedExtra`, `request.deposit`을 같은 모양으로 채운다 |

### 화면별로 바꿀 호출 (지금 `store.set` 하는 곳)

| 화면 | 지금 | 서버 모드 |
|---|---|---|
| S04 대타 등록 | `s.requests.unshift({...})` | `const r = await api.requests.create(d)` → `nav('s07', { id: r.id })` |
| S06 대타 지원·재제안 | applications push / 수정 + 알림 | `await act(store, (a) => a.requests.apply(request.id, { proposedExtra: extra, message }))` |
| S08 / A05 역제안 | `x.counterExtra = counter` | `api.applications.counter(app.id, counter, reason)` |
| A05W 다시 제안 | `workerPropose(s, id, v, reason)` | `api.applications.rebid(app.id, { proposedExtra: v, message: reason })` |
| A05W 수락 | `workerAccept(s, id)` | `api.applications.acceptCounter(app.id)` (역제안이 없으면 최초 추가 보상으로 합의) |
| A05W 역제안 거절 | `workerReject(s, id)` | `api.applications.rejectCounter(app.id)` |
| A05W 지원 철회 | `workerWithdraw(s, id)` | `api.applications.withdraw(app.id)` |
| A05W 데모 "요청자 응답" | `demoRequesterReply` | 요청자 합의는 `api.applications.accept(app.id)`(요청자 id로), 역제안은 `counter`. 1인 시연 흉내라서 서버 모드에서는 빼도 된다 |
| A06 최종 확정 동의·거절 | `A.agreed = true` + 겹치는 지원 지우기 / `A.selected = false` | `api.applications.agree(app.id)`(겹치는 지원 닫기는 서버가 함) / `api.applications.decline(app.id)` |
| A06 데모 예치 | `R.deposit = {...}` | `api.requests.deposit(r.id)`(요청자 id로) |
| A07 대타 요청 닫기 | `R.status = 'canceled'` | `api.requests.cancel(r.id)` |
| S13 상태 진행·제안 수락 | `advance(r, status)` / `setOffer(o, status)` | `api.deals.setStatus(deal.id, status)` / `api.offers.accept(id)`·`reject(id)` |
| S09 승인 링크 공유 | `sharedAt` 기록 | `const { link } = await api.requests.share(r.id)` |
| S10 사업주 승인 | ownerApproved 고치기 + 알림 | 들어올 때 `api.owner.view(token, code)`(코드 확인도 서버가 함), 보낼 때 `api.owner.decide(token, code, { approve:[...approvedIds], rejectAll, reviewed:[...reviewedIds] })` |
| S11 최종 선택 | selected 고치기 | `api.requests.select(r.id, pick)` (승인 안 된 사람이면 409 `not_approved`) |
| S11 데모 "전부 승인" 버튼 | 대기 중인 지원 모두 승인 | `api.owner.decide(r.ownerToken, '1225', { approve: pendingIds, reviewed: pendingIds })` |
| S12 예치·동의 | `R.deposit = {...}`, `A.agreed = true` | 요청자는 `api.requests.deposit(r.id)`, 근무자는 `api.applications.agree(a.id)`. 둘 다 끝나면 서버가 확정함(겹치면 409 `time_conflict`) |
| S13·S21 근무 중·완료 | status 고치기 | `api.deals.setStatus(deal.id, 'working' \| 'done')` (deal id는 `state.deals`에서 `refId === r.id`) |
| S22 정산 | — | `api.deals.setStatus(deal.id, 'settled')` → 예치금 지급 |
| S15 직접 제안 | offers push | `api.offers.create({ workerId, pay, hours, message })` |
| S16 대기 시간 등록 | standby push | `api.standby.create({...})` |
| S17 대기 계약 제안 | standbyOffers push | `api.standby.offer(standbyId, { ownerShop, standbyPay, hourly, callRule })` |
| S18 대기 제안 수락·거절 | 상태 문자열 '대기 계약 확정'·'자동 거절' | `api.standby.acceptOffer(id)` / `rejectOffer(id)`. 서버 상태 값은 `accepted`·`auto_rejected`·`rejected`라서 화면 라벨로 바꿔 보여 준다 |
| S19·S20 긴급 요청·호출 | emergencies push / status | `api.emergencies.create(...)`, `accept(id)`, `confirm(id)` |
| S01 시세 칩 | requests 에서 계산 | `state.market`(체결가·평균) |
| 알림 읽음 | `n.read = true` | `api.notifications.read(id)` |

오류 처리는 이렇게 한다.

```js
try { await act(store, (a) => a.requests.select(r.id, pick)); }
catch (e) { toast(e.message, 'error'); }
```

서버 오류 문구는 한국어라서 그대로 토스트에 보여 줄 수 있다.

## 아직 안 한 것

- **화면 연결**: 핵심 흐름(S04→S06→A05W→S07/S08→S09→S10→S11→A06→S12)은 연결했다. 나머지는 위 '아직 목업 그대로인 화면' 목록과 표대로 바꾸면 된다.
- **app.js import**: `app.js`가 `import './api.js';`로 부른다(12f4099). 그래서 dist 빌드가 통과한다. 아무도 부르지 않는 동안에는 esbuild가 api.js 코드를 빼서 정적 링크에 네트워크 코드가 없다.
- **지원자 수**: 서버 모드의 `/api/state`에는 남의 요청에 들어온 지원서가 없다(비공개 입찰). S01은 `applicantCount(r)`로 바꿨다. 내 요청만 보는 S03·S07·S09·S10·S11·S13은 지원서를 다 받으므로 그대로 둔다.
- **상태 이름**: 화면 일부(S17·S18·S20)는 한국어 상태('대기 계약 확정', '호출 수락')를 쓴다. 서버는 영어 키를 쓰지만 한국어 값도 저장·비교는 받아 준다.
- **대기·긴급 목록 공개 범위**: 데모 화면이 그대로 돌도록 대기 제안·긴급 요청 목록은 공개로 두었다. 비공개는 대타 입찰(지원 금액·협상 내역)에만 건다.
- **사업주 대시보드(S23)**: `/api/state?me=u1`은 내 요청의 ownerToken만 준다. 사업주 id로 부르면(`X-User-Id: own1`, `GET /api/requests`) 그 매장 요청의 토큰도 나온다. 다른 매장 요청의 승인 링크는 그 요청자만 연다.
- **보류**: `instantConfirm`(조기 확정)과 1,000원 단위는 저장만 하고 강제하지 않는다(피그마에서 정책 미확정).
