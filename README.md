# 대타 클로스 · 크리스마스 대타 거래소

얍커톤 13조. 크리스마스에 쉬고 싶은 사람의 근무를, 그날 시간이 비는 솔로가 대신 서고 추가 보상을 받는 대타 거래 서비스.

- 디자인(Figma): [얍커톤 / Wireframe](https://www.figma.com/design/UEDru8o1rfZg4CkqDewfcj/%EC%96%8D%EC%BB%A4%ED%86%A4?node-id=30-5406)
- 기획 문서: [docs/PRD.md](docs/PRD.md) 외 `docs/` (이전 프로토타입 브랜치 `feat/solo-exchange`에서 가져옴)
- 공개 주소: https://yapp.daeheekim.dev
- UX 라이팅 규칙(토스 보이스톤): [docs/UX_WRITING.md](docs/UX_WRITING.md)

## 팀

| GitHub | 이름 | 역할 |
| --- | --- | --- |
| [@GUMBOKIM](https://github.com/GUMBOKIM) | 김대희 | 개발 |
| [@gkdmsgus](https://github.com/gkdmsgus) | 하은현 | |
| [@sb03-bit](https://github.com/sb03-bit) | 정시빈 | |
| [@TheKimPie](https://github.com/TheKimPie) | 김주원 | |

> 역할 빈칸은 각자 채워 주세요.

## 기술 스택

| 영역 | 사용 |
| --- | --- |
| 런타임 · 번들러 · 패키지 매니저 | [Bun](https://bun.sh) 1.4+ |
| 서버 | `Bun.serve` 하나로 프론트 + API를 같이 서빙 (풀스택), API 라우팅은 [Hono](https://hono.dev) |
| 프론트 | React 19 + TypeScript, [TanStack Router](https://tanstack.com/router) (코드 기반 라우트, CSR) |
| 스타일 | 순수 CSS + Figma 변수를 옮긴 디자인 토큰 (`src/frontend/ds/tokens.css`), 폰트 Pretendard |
| 백엔드 · DB | Hono + `bun:sqlite` (`data/app.db`, WAL), zod 검증, 쿠키 세션, Bun WebSocket(pub/sub) — 아래 [백엔드](#백엔드) |

## 실행

```bash
bun install
bun run dev        # 개발 서버 http://localhost:4173 (파일 바꾸면 새로고침)
bun run start      # 프로덕션 모드 (번들 최적화)
bun run typecheck  # 타입 검사
bun test           # 백엔드 테스트 (메모리 DB)
bun run seed       # data/app.db 를 시연 데이터로 다시 채움
bun run db:reset   # DB 파일을 지우고 스키마부터 다시 만든 뒤 시드
```

포트는 `PORT=3000 bun run dev`처럼 바꾼다.

- 모든 화면 바로가기: http://localhost:4173/screens
- 서버를 처음 켤 때 DB가 비어 있으면 시연 데이터를 자동으로 넣는다 (`SEED=0`이면 안 넣음). DB 경로는 `DB_PATH`로 바꾼다.
- 화면은 아직 `src/frontend/mocks/`의 가짜 데이터로 그린다. API 연결은 아래 [백엔드](#백엔드) 참고.

> 개발 모드는 HMR(핫 리로드)을 꺼 두었다. Bun 1.4의 HMR 번들러가 TanStack Router의 순환 import를 못 풀어 화면이 깨진다. 저장 후 브라우저를 새로고침하면 된다.

## 폴더 구조

```
src/
  backend/
    index.ts         진입점 — DB 열기·(빈 DB면) 시드·서버 시작
    server.ts        Bun.serve 조립 — /api/* 는 Hono, /ws 는 WebSocket, 나머지는 프론트(index.html)
    app.ts           /api 라우터 (앱 컨트롤러 마운트, 공통 오류 처리, AppType)
    container.ts     조립 루트: db → 레포지토리 → 도메인 서비스 → 앱 서비스
    app/             애플리케이션 레이어 (유스케이스별 controller + app-service)
    domain/          도메인 레이어 (member · auction · chat · market · notification)
    realtime/        WebSocket 핸들러, 토픽, Realtime 발행 인터페이스
    common/          오류, 세션·역할 미들웨어, 검증 도우미, 트랜잭션
    db/              연결, migrations/*.sql, seed.ts, reset.ts
    __tests__/       bun test (흐름·토큰·WebSocket)
  frontend/
    index.html       HTML 진입점 (Bun이 TSX·CSS를 번들링)
    main.tsx         React 시작
    router.tsx       TanStack Router 라우트
    screens.ts       화면 목록 (화면 ID ↔ 경로 ↔ Figma 노드)
    ds/              디자인 시스템
      tokens.css       색·반경·글자 스타일 토큰 (Figma 변수 이름 그대로)
      base.css         공통 스타일 (ds-* 클래스)
      components.tsx   AppBar, BottomNav, Button, Input, Chip, Badge, ShiftCard, PayBox, HourTimeline …
      icons.tsx        Figma 아이콘 (assets/icons/*.svg)
    pages/           화면 하나당 파일 하나 (S01.tsx, L01.tsx …)
    mocks/           가짜 데이터
docs/                기획·API·시연 문서
```

### 화면을 새로 만들 때

1. `src/frontend/screens.ts`에서 화면 ID와 경로, Figma 노드를 확인한다.
2. `src/frontend/pages/<ID>.tsx`를 채운다. `ds/`의 컴포넌트를 먼저 쓰고, 화면 전용 스타일은 `pages/<ID>.css`에 둔다.
3. 색·글자 크기는 직접 쓰지 말고 `tokens.css` 변수와 `t-*` 클래스(`t-heading-s`, `t-body-xs` …)를 쓴다.

## 백엔드

`bun:sqlite` 하나, 외부 서버 없음. 스키마는 `src/backend/db/migrations/*.sql`이고 서버가 켜질 때 안 돌린 것만 적용한다.

### 레이어

```
HTTP /api/*                         WebSocket /ws
   │                                    │
   ▼                                    ▼
app/<기능>/<기능>.controller.ts     realtime/ws.ts           요청 파싱·검증(zod), 세션 사용자, 응답 모양
   │  (앱 서비스 메서드 하나 호출)       │
   ▼                                    ▼
app/<기능>/<기능>.app-service.ts  ──► Realtime.publish        유스케이스: 트랜잭션, 권한(“공고 주인만”),
   │  (여러 도메인 조합 가능)            (커밋 뒤)              여러 도메인 조합, 알림·이벤트 발행
   ▼
domain/<도메인>/*.service.ts                                 규칙·상태 전이 (자기 도메인 레포지토리만)
   ▼
domain/<도메인>/*.repository.ts                              SQL만, 타입 있는 행을 돌려줌
   ▼
bun:sqlite (data/app.db)
```

규칙
- 컨트롤러는 SQL도 도메인 호출도 하지 않는다. 앱 서비스 메서드 하나만 부른다.
- 앱 서비스가 트랜잭션(`common/transaction.ts`)과 권한 검사를 가진다. 예) 거래 확정 = `auction.deal` + `auction.shift` + `auction.bid` + `chat.openRoom`, 사장님 승인 = `auction.approval` + `auction.bid`.
- 도메인 서비스는 다른 도메인을 부르지 않는다. 다른 도메인 정보(이름·이력서 등)는 앱 서비스가 붙인다(`app/shared/views.ts`).
- 실시간 이벤트·알림은 커밋이 끝난 뒤 앱 서비스가 보낸다(`app/shared/events.ts`의 `batch() … flush()`). 도메인은 WebSocket을 모른다.
- 예외: `domain/market`은 auction 표(shifts·deals)를 읽기만 하는 집계 쿼리(읽기 모델)다.

| 도메인 | 내용 |
| --- | --- |
| `member` | 회원(user)·세션(session)·이력서(resume, 경력 여러 건)·근무 가능 시간(availability) |
| `auction` | 대타 경매(shift)·지원과 보상 협상(bid)·사장님 승인 링크(approval)·거래(deal)·직접 제안(offer) |
| `chat` | 거래 당사자 채팅방·메시지·읽음 |
| `market` | 홈 시세 카드·M01 분야·지역별 집계 |
| `notification` | 사용자별 알림 |

| 앱 (`app/`) | 화면 |
| --- | --- |
| `auth` | L01·L02·L03, MY·S16 프로필 |
| `worker` | RS1·RS2 이력서, S05 근무 가능 시간, S01B·S14 근무 가능 인력 |
| `shift` | S01·S02·S03·S04 |
| `bid` | S06·S07·S08·A05 |
| `approval` | S09·S10 |
| `deal` | S11·S12·A06·S13·A07 (A07-a는 확정 거래 상세: 보증금 상태·근무 완료 확인·노쇼 신고·확정 취소) |
| `offer` | S15, S13 보낸·받은 제안 |
| `chat` | C01·C02 |
| `notification` | 알림 |
| `market` | S01 시세 카드, M01 분야·지역별 표 |
| `realtime` | WebSocket 연결·구독 권한 |

### 거래 흐름

```
S04 등록(open) → S06 지원(bid active) ⇄ S08·A05 보상 협상(제안·수락·거절)
→ S09 승인 링크 → S10 사장님 승인(owner_approval approved)
→ S11 최종 선택(shift selected, deal pending) → S12 요청자 동의 + A06 근무자 동의
→ 낙찰(deal confirmed, shift won, 나머지 지원 lost, 채팅방 생성)
→ 근무 완료 확인(outcome completed) | 노쇼 신고(outcome no_show) | 확정 후 요청자 취소(deal canceled, shift canceled)
기한: 경매 마감까지 지원 없음 → unsold(유찰), 확정 기한 넘김 → expired(만료)
```

#### 노쇼 보증금

요청자(대타 구하는 사람)가 S12에서 확정할 때 추가 보상과 같이 노쇼 보증금을 예치한다. 테스트 결제라 실제 돈은 움직이지 않는다.

- 금액: 기본 급여의 절반, 100원 단위 버림 (`noShowDepositOf`, 예: 75,000원 → 37,500원). 거래가 생길 때 `depositAmount`로 고정한다.
- 상태 `depositStatus`: `none`(예치 전) → `held`(예치) → `refunded` | `forfeited`

| 언제 | 거래 | 보증금 | 그 밖에 |
| --- | --- | --- | --- |
| S12 요청자 동의 | pending 그대로 (근무자도 동의하면 confirmed) | `held` | |
| 직접 제안 수락 (S13 받은 제안) | 바로 confirmed | `held` | 요청자는 S15에서 제안을 보낼 때 금액을 보고, 근무자가 수락해 거래가 생기는 순간 예치된다 |
| 근무 완료 확인 (양쪽) | `outcome: completed` | `refunded` (요청자에게) | |
| 노쇼 신고 (요청자) | `outcome: no_show` | `refunded` (요청자에게 전액) | 근무자 `noShowCount` +1, 신뢰도가 있으면 0.5 내림. S07·S08·S14에 "노쇼 N회" |
| 확정 후 취소 (요청자) | canceled, 공고도 canceled | `forfeited` (근무자에게 보상) | |
| 확정 전 취소·만료 | canceled · expired | 예치했으면 `refunded` | |

- 결과가 나도 `status`는 `confirmed`로 둔다(`outcome`·`completedAt`·`noShowAt`으로 구분). 완료 거래 수(`stats.completedDeals`)에서 노쇼는 뺀다.
- 지금은 시연을 위해 확정 거래면 언제든 완료를 확인할 수 있다. 원래는 근무 시작 시각 뒤에만 된다 (`DealService.complete` TODO).

- 비공개 입찰: 지원 금액·협상 내역은 공고 주인과 지원한 본인만 본다. 최대 추가 보상(`maxExtra`)은 공고 주인만 받는다.
- 경매 마감 전 선택은 `earlyConfirm: true`인 공고만 된다.
- 기본 급여는 최저시급(10,320원) × 휴게 뺀 근무 시간 이상이어야 한다.
- 승인 링크는 만료 시각이 있고, 새로 만들거나 끊으면 이전 링크는 410으로 막힌다.

### 시드 계정 (비밀번호 모두 `demo1234`)

| 아이디 | 이름 | 역할 | 메모 |
| --- | --- | --- | --- |
| `requester` | 이지민 (u1) | 요청자 | r1 카페 소복 성수점 주인, 채팅방 c1 |
| `requester2` | 윤하늘 (u2) | 요청자 | r2 파스타공방 건대점·r3 윈터마켓 팝업스토어, 채팅방 c2 |
| `worker` | 김하린 (w5) | 근무자 | 이력서 경력 3건, r1 협상 중(b1), r2 지원(b5) |
| `worker2` … `worker7` | 정우진(w1)·한유나(w2)·윤재희(w3)·오태민(w4)·박도윤(w6)·최서연(w7) | 근무자 | S01B 인력·지원자 |

- 사장님 승인 링크: `/approve/own-r1` (토큰 `own-r1`)
- 노쇼 보증금: 확정 거래 d1·d2는 예치 중(`held`). 지난 거래(d-h1~h5)는 끝난 상태이고, 정우진(w1, `worker2`)은 노쇼 1회(신뢰도 4.2)라 S07 r1 지원자·S14 `/workers/w1`에 "노쇼 1회"가 보인다
- 프론트 목업 경로 ID: 공고 `r1`, 지원 `b1`(S08 `/applicants/$id`와 A05 `/bids/$id` 모두 지원 ID를 쓴다), 근무자 `w1`, 채팅방 `c1`
- 경매 마감 시각은 시드한 때 기준 3·5·12시간 뒤다. 시연 전에 `bun run seed`로 다시 채운다.

### API

모든 응답은 JSON, 오류는 `{ "error": { "code": "…", "message": "한국어 설명" } }` (400 검증, 401 로그인, 403 권한, 404 없음, 409 흐름상 안 됨, 410 만료·끊긴 링크). 로그인은 httpOnly 쿠키 `sid`.
프론트는 `import type { AppType } from "../backend/app.ts"` 후 `hc<AppType>("/")`(Hono RPC)로 타입 있게 부를 수 있다.

| 메서드 | 경로 | 인증 | 설명 |
| --- | --- | --- | --- |
| GET | `/api/health` | - | 상태 |
| POST | `/api/auth/signup` | - | 가입 + 로그인 `{loginId,password,name,age,birthDate,phone,role}` |
| POST | `/api/auth/login` · `/api/auth/logout` | - | 로그인·로그아웃 |
| GET · PATCH | `/api/auth/me` | 로그인 | 내 정보 · `{name?,phone?,character?}` |
| GET · PUT · DELETE | `/api/resumes/me` | 근무자 | 내 이력서 (PUT은 경력까지 통째로 교체) |
| GET · PUT · DELETE | `/api/availability/me` | 근무자 | 내 근무 가능 시간 |
| GET | `/api/workers?date&region&field&startHour&endHour&urgent=1&sort=pay\|rating\|recent&page&limit` | 로그인 | 근무 가능 인력 `{workers, total, page, limit}`. 지금 역할과 상관없이 가능 시간을 공개한 회원(나 자신 제외). `urgent=1` = 도착 시간 있는 사람만, `pay` = 희망 시급 낮은 순(총 보상은 시간으로 환산), `rating` = 신뢰도·완료 거래순, 기본 `recent` |
| GET | `/api/workers/:id` | 로그인 | 근무자 상세 (이력서·가능 시간·거래 통계·`noShowCount`). 역할을 요청자로 바꿔도 가능 시간을 공개했으면 보인다. 지원(`bid.worker`)에도 `noShowCount`가 붙는다 |
| GET | `/api/shifts?region&category=카페,판매&date&minTotal&negotiable&status&mine&sort=latest\|total\|deadline` | - | 대타 목록 (기본 open) |
| POST | `/api/shifts` | 요청자 | 대타 등록 |
| GET | `/api/shifts/:id` | - | 대타 상세 (`biddingOpen`, `myBidId`) |
| PATCH | `/api/shifts/:id` | 공고 주인 | 수정 (근무 조건이 바뀌면 `reapproval: true`, 승인 초기화) |
| POST | `/api/shifts/:id/cancel` | 공고 주인 | 취소 |
| POST | `/api/shifts/:id/bids` | 근무자 | 지원 `{amount?, message?}` |
| GET | `/api/shifts/:id/bids?sort=amount\|latest\|approved` | 공고 주인 | 지원자 목록 |
| GET | `/api/bids/me` | 근무자 | 내 지원 내역 |
| GET | `/api/bids/:id` | 당사자 | 지원 상세 + 협상 내역 + 거래 |
| POST | `/api/bids/:id/offers` | 당사자 | 다시 제안 `{amount, reason?}` |
| POST | `/api/bids/:id/accept` · `/reject` | 당사자 | 상대 제안 수락(합의)·거절 |
| POST | `/api/bids/:id/withdraw` | 지원자 | 지원 철회 |
| POST · GET · DELETE | `/api/shifts/:id/approval-link` | 공고 주인 | 승인 링크 만들기(교체)·현재 링크·끊기 |
| GET | `/api/approvals/:token` | 토큰 | 사장님 화면 (지원자·이력서, 금액 없음) |
| POST | `/api/approvals/:token/decisions` | 토큰 | `{approve:[bidId], reject:[bidId]}` |
| POST | `/api/shifts/:id/select` | 공고 주인 | 최종 선택 `{bidId}` → 확정 대기 거래 |
| GET | `/api/deals?status` · `/api/deals/:id` | 당사자 | 내 거래 (`region`·`tasks`·`breakMinutes`·`approvedAt` 포함. 직접 제안 거래는 region·approvedAt null). 노쇼 보증금 `depositAmount`·`depositStatus`, 결과 `outcome`·`completedAt`·`noShowAt`·`canceledAt` |
| POST | `/api/deals/:id/confirm` | 당사자 | 동의 (양쪽 다 하면 확정·채팅방) |
| POST | `/api/deals/:id/cancel` | 당사자 · 확정 뒤엔 요청자 | 확정 대기 거래 취소 (A06 거절, 예치한 보증금 환불). 확정된 거래면 요청자만 취소할 수 있고 노쇼 보증금은 근무자에게 간다(`forfeited`), 공고도 취소 |
| POST | `/api/deals/:id/complete` | 당사자 | 근무 완료 확인 (확정 거래, 결과 전) → `outcome: completed`, 보증금 `refunded` |
| POST | `/api/deals/:id/no-show` | 요청자 | 근무자 노쇼 신고 (확정 거래, 결과 전) → `outcome: no_show`, 보증금 `refunded`, 근무자 노쇼 횟수 +1·신뢰도 −0.5. 근무자가 부르면 403 `NOT_REQUESTER` |
| POST | `/api/offers` | 요청자 | 직접 제안 `{workerId, shiftId? \| storeName+date+basePay, startTime, endTime, extraPay}` (받는 사람은 가능 시간이나 이력서가 있으면 지금 역할과 상관없음) |
| GET | `/api/offers?status` · `/api/offers/:id` | 당사자 | 내가 보낸 제안 + 받은 제안 (지금 역할과 상관없음, `workerId`가 나면 받은 제안) |
| POST | `/api/offers/:id/accept` · `/reject` | 받은 사람 | 수락(확정 거래·채팅방)·거절. 지금 역할과 상관없이 `offer.workerId`가 나여야 한다 |
| POST | `/api/offers/:id/cancel` | 요청자 | 대기 중인 제안 취소 (근무자에게 `offer.canceled` 알림) |
| GET | `/api/chat/rooms` · `/api/chat/rooms/:id` | 당사자 | 채팅방 목록(상대·마지막 메시지·안 읽은 수)·상세. `deal`에 `id·shiftId·bidId·basePay·extraPay·totalPay`, `myRole` |
| GET | `/api/chat/rooms/:id/messages?after\|before&limit` | 당사자 | `{messages, hasMore}` (읽음 처리). `after` 있으면 그 뒤(오래된 순), 없으면 최신 `limit`개(`before` 앞에서), 오래된 순 |
| POST | `/api/chat/rooms/:id/messages` | 당사자 | 보내기 `{body}` |
| GET | `/api/notifications?unread&limit` | 로그인 | 알림 + 안 읽은 수 |
| POST | `/api/notifications/:id/read` · `/read-all` | 로그인 | 읽음 |
| GET | `/api/market/stats` | - | 시세 카드 (모집 수, 평균 총 보상, 시간대별) + M01 `byCategory`·`byRegion` `[{key, avgTotal, count, changePercent}]` (확정 거래+모집 중 공고, 지난 24시간 vs 그 전 24시간. 그 전 24시간이 비면 그 이전 전체 평균과 비교, 이전 표본이 없으면 null) |

### 실시간 (WebSocket)

`GET /ws`로 연결한다. 세션 쿠키로 인증하고, 사장님은 `?ownerToken=<토큰>`으로 연결한다. 둘 다 없으면 401. 프론트(`lib/realtime.ts`)는 로그인했거나 ownerToken이 있을 때만 연결하고, 열리기 전에 끊기면(401) 로그인 상태가 바뀔 때까지 다시 시도하지 않는다.

```jsonc
// 클라이언트 → 서버
{ "type": "subscribe", "topic": "chat:c1" }
{ "type": "unsubscribe", "topic": "chat:c1" }
{ "type": "chat.send", "roomId": "c1", "body": "안녕하세요" }   // POST와 같은 앱 서비스로 저장·발행
{ "type": "ping" }
// 서버 → 클라이언트
{ "topic": "chat:c1", "event": "message.created", "data": { … } }
{ "type": "subscribed", "topic": "chat:c1" } · { "type": "error", "code": "FORBIDDEN_TOPIC", "topic": "…" }
```

| 토픽 | 누가 구독 | 이벤트 → data |
| --- | --- | --- |
| `chat:<roomId>` | 방의 두 당사자 | `message.created` → 메시지, `read` → `{roomId,userId,lastReadMessageId}` |
| `shift:<shiftId>` | 로그인한 누구나 | `bid.created`·`bid.withdrawn` → `{shiftId,applicantCount}` (금액 없음), `offer.countered` → `{shiftId,bidId,from}`, `approval.updated` → `{shiftId,approvedCount}`, `deal.selected`·`deal.canceled`·`deal.confirmed` → `{shiftId,dealId}`, `deal.completed`·`deal.no_show`(·확정 후 `deal.canceled`) → `{shiftId,dealId,depositStatus,outcome}`, `shift.updated`, `shift.closed` → `{shiftId,status}` (unsold·expired·canceled) |
| `approval:<shiftId>` | 그 공고 승인 토큰을 가진 사장님, 공고 주인 | `bid.created`, `approval.updated` |
| `user:<userId>` | 본인 | `notification.created` → 알림(`/api/notifications`와 같은 모양), `chat.message` → `{roomId,message,senderName}` |
| `market` | 누구나 | `stats.updated` (data 없음 — `/api/market/stats`를 다시 부른다) |

알림 종류(`kind`): `bid.created`, `bid.withdrawn`, `offer.countered`, `offer.accepted`, `offer.rejected`, `approval.updated`, `deal.selected`, `deal.agreed`, `deal.canceled`, `deal.won`, `deal.lost`, `deal.completed`, `deal.no_show`, `offer.received`, `shift.closed`. 각 알림에 프론트 경로 `link`가 있다.

유찰·만료는 읽을 때와 30초마다 정리하고, 바뀌면 `shift.closed`와 알림을 보낸다.

> `docs/API.md`는 이전 프로토타입(Express) 문서라 지금 API와 다르다.

## 화면 목록

`src/frontend/screens.ts` 기준. 실행 중이면 `/screens`에서 전부 열어볼 수 있다.

| 그룹 | 화면 |
| --- | --- |
| 로그인·회원가입 | L01 로그인 `/login`, L02 계정 만들기 `/signup`, L03 역할 선택 `/signup/role` |
| ① 대타 요청자 | S01 홈 `/`, S02 필터, S04 대타 등록, S07 지원자 목록, S08 지원자 상세, S09 승인 링크 공유, S11 최종 선택, S12 거래 확정, A07-a 낙찰, S13 내 거래 |
| ② 대타 근무자 | S03 대타 상세, S06 대타 지원, A05 보상 협상, A06 최종 낙찰 확인, S05 근무 가능 시간 등록, S16 프로필 이미지 |
| ③ 사업주 | S10 사업주 승인 `/approve/$token` (로그인 없음, 링크로만 접근) |
| ④ 직접 제안 | S01-B 근무 가능 인력, S14 근무자 상세, S15 근무 제안 |
| ⑤ 경매 종료 | A07-b 유찰, A07-c 거래 만료, A07-d 낙찰 실패 |
| 채팅 | C01 채팅 목록, C02 채팅방 |

## 서빙 (지금 공개 주소가 뜨는 방식)

https://yapp.daeheekim.dev 는 김대희 맥에서 돌아가는 앱을 Cloudflare Tunnel로 내보낸 것이다. 서버가 따로 있지 않다.

```
브라우저 → yapp.daeheekim.dev (Cloudflare) → cloudflared 터널 "yapp" → 김대희 맥 localhost:4173 → bun run start
```

- 맥에서 앱 실행: `PORT=4173 bun run start`
- 터널 실행: `cloudflared tunnel --config ~/.cloudflared/yapp.yml run yapp` (설정: `yapp.daeheekim.dev → http://localhost:4173`)
- 공개 설정: `*.daeheekim.dev`에 걸린 Cloudflare Access 로그인을 `yapp.daeheekim.dev`만 Bypass(누구나 접속)로 열어 두었다.
- 맥이 꺼지거나 위 두 프로세스가 멈추면 사이트도 내려간다(Cloudflare 530 에러). 다시 두 명령을 실행하면 된다.
- 캐시 주의: Cloudflare가 JS·CSS를 캐시할 수 있다. 프로덕션 번들은 파일 이름에 해시가 붙어서 배포마다 새로 받는다.

## 브랜치

| 브랜치 | 내용 |
| --- | --- |
| `main` | 지금 작업 (Bun 풀스택, 이 README) |
| `feat/solo-exchange` | 이전 프로토타입 (Node + Express + 바닐라 JS, S01~S25 화면과 SQLite API). 백엔드 만들 때 참고 |
