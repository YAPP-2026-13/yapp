# SOLO EXCHANGE · 크리스마스 대타 거래소

얍커톤 13조. 크리스마스에 쉬고 싶은 사람의 근무를, 그날 시간이 비는 솔로가 대신 서고 추가 보상을 받는 대타 거래 서비스.

- 디자인(Figma): [얍커톤 / Wireframe](https://www.figma.com/design/UEDru8o1rfZg4CkqDewfcj/%EC%96%8D%EC%BB%A4%ED%86%A4?node-id=30-5406)
- 기획 문서: [docs/PRD.md](docs/PRD.md) 외 `docs/` (이전 프로토타입 브랜치 `feat/solo-exchange`에서 가져옴)
- 공개 주소: https://yapp.daeheekim.dev

## 팀

| GitHub | 이름 | 역할 |
| --- | --- | --- |
| [@GUMBOKIM](https://github.com/GUMBOKIM) | 김대희 | 개발 |
| [@gkdmsgus](https://github.com/gkdmsgus) | 하은현 | |
| [@sb03-bit](https://github.com/sb03-bit) | Sibeen Joung | |
| [@TheKimPie](https://github.com/TheKimPie) | (KimPie) | |

> 이름·역할 빈칸은 각자 채워 주세요.

## 기술 스택

| 영역 | 사용 |
| --- | --- |
| 런타임 · 번들러 · 패키지 매니저 | [Bun](https://bun.sh) 1.4+ |
| 서버 | `Bun.serve` 하나로 프론트 + API를 같이 서빙 (풀스택), API 라우팅은 [Hono](https://hono.dev) |
| 프론트 | React 19 + TypeScript, [TanStack Router](https://tanstack.com/router) (코드 기반 라우트, CSR) |
| 스타일 | 순수 CSS + Figma 변수를 옮긴 디자인 토큰 (`src/frontend/ds/tokens.css`), 폰트 Pretendard |
| 백엔드 · DB | **미정** — 화면을 먼저 만들고 정한다 (지금은 `/api/health`만 있음) |

## 실행

```bash
bun install
bun run dev        # 개발 서버 http://localhost:4173 (파일 바꾸면 새로고침)
bun run start      # 프로덕션 모드 (번들 최적화)
bun run typecheck  # 타입 검사
```

포트는 `PORT=3000 bun run dev`처럼 바꾼다.

- 모든 화면 바로가기: http://localhost:4173/screens
- 지금은 API를 쓰지 않는다. 화면은 `src/frontend/mocks/data.ts`의 가짜 데이터로 그린다.

> 개발 모드는 HMR(핫 리로드)을 꺼 두었다. Bun 1.4의 HMR 번들러가 TanStack Router의 순환 import를 못 풀어 화면이 깨진다. 저장 후 브라우저를 새로고침하면 된다.

## 폴더 구조

```
src/
  backend/
    index.ts         Bun.serve 진입점 — /api/* 는 Hono, 나머지는 프론트(index.html)
    app.ts           Hono API (/api/health)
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
