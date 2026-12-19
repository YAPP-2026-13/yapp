# yapp.daeheekim.dev 프런트를 SOLO SQLite 서버에 붙이기 (임시)

필요: Node 24 이상(`node:sqlite` 사용). 이 저장소 전체를 받아 저장소 루트에서 실행한다.

```bash
npm install                                   # express 하나 설치 (처음 한 번)
PORT=3000 npm start                           # API 서버. DB는 data/solo.db (SOLO_DB=경로 로 바꿀 수 있음)
YAPP_PORT=8080 API_ORIGIN=http://127.0.0.1:3000 node integrations/yapp/serve.mjs   # 프런트 + /api 중계
# 브라우저: http://localhost:8080   (Windows PowerShell은 $env:PORT=3000; npm start 처럼 쓴다)
curl -X POST http://127.0.0.1:3000/api/yapp/reset   # 데모 데이터 처음 상태로 (필요할 때만)
```

- `npm run seed`는 필요 없다. 그 명령은 SOLO 화면용 표만 다시 채운다. yapp 데이터는 첫 GET 때 `integrations/yapp/data.js`의 `SEED()`로 채워지고, `npm run seed`로는 지워지지 않는다. 되돌릴 때는 위의 reset을 쓴다.
- `data.js`의 `version`을 올리면 서버가 다음 요청 때 새 SEED로 다시 채운다. `data.js`를 고쳤으면 서버를 다시 켠다.

## 정적 파일 위치

이 폴더의 `index.html`, `app.js`, `data.js`, `styles.css` 네 개를 사이트 루트(`/`)에 둔다. `index.html`이 `/app.js`처럼 절대 경로로 부르기 때문이다. `serve.mjs`를 쓰면 이 폴더를 그대로 루트로 내보낸다.

지금 쓰는 정적 서버를 그대로 둘 경우에는 `app.js`만 이 폴더 것으로 바꾸고, `/api/` 요청을 API 서버로 넘기면 된다.

```nginx
location /api/ { proxy_pass http://127.0.0.1:3000; }    # 경로를 자르지 않는다 (/api/yapp/state 그대로)
```

```caddy
handle /api/* { reverse_proxy 127.0.0.1:3000 }
```

Cloudflare Tunnel이라면 같은 호스트에서 `/api/*` 경로 규칙을 `http://localhost:3000`으로 향하게 한다.

## 바뀐 것

- `app.js`: `save()` 옆에 서버 동기화만 붙였다. 차이는 `patches/app.js.patch`, 원본은 `app.orig.js`에 있다.
  - 열면 localStorage로 먼저 그리고, 곧이어 `GET /api/yapp/state`로 서버 값을 받아 다시 그린다. 그 뒤에는 5초마다, 그리고 창에 포커스가 올 때 다시 받는다. 시트가 열려 있거나 입력 중일 때는 받지 않는다.
  - 저장할 때마다 `PUT /api/yapp/state`로 `{ rev, state }`를 보낸다. 그사이 다른 화면이 먼저 저장했으면 409가 오고, 서버 값으로 맞춘 뒤 "다른 화면에서 먼저 바뀌어 최신 상태로 맞췄어요"를 띄운다. 이때 방금 한 동작은 저장되지 않으니 다시 해야 한다.
  - 역할(`personaId`)은 브라우저마다 따로 두고 서버에 보내지 않는다.
  - 서버가 없거나 `/api`가 JSON으로 답하지 않으면, 처음 한 번 실패한 뒤 동기화를 끄고 원래처럼 localStorage만 쓴다. 이때 브라우저 콘솔에 실패한 요청 한 줄(404 또는 502)이 남는다.
- `index.html`(`patches/index.html.patch`): 받은 `index.html`이 지금 `app.js`와 판이 달랐다. `#ticker`가 없고 `#persona`가 `<select>`가 아니라 `<a>`여서, 원본 그대로도 첫 화면에서 TypeError가 났다. 그래서 두 요소를 `app.js`가 기대하는 모양으로 되살리고, 캐시를 피하려고 `app.js?v=` 값을 바꿨다. 새 `index.html`에 맞는 새 `app.js`가 있다면 그쪽에 `patches/app.js.patch`만 적용한다.

## API

| 요청 | 내용 |
| --- | --- |
| `GET /api/yapp/state?as=<personaId>` | `{ rev, version, savedAt, savedBy, state }`. `state`는 `SEED()` 모양이고 `personaId`는 빠져 있다. |
| `PUT /api/yapp/state?as=<personaId>` | 본문 `{ rev, state }`. `state.version`이 다르면 409 `version_mismatch`, `rev`가 다르면 409 `stale_rev`이고 둘 다 최신 state를 함께 준다. 바뀐 게 없으면 rev를 올리지 않는다. 저장 시각(`savedAt`)과 저장한 역할(`savedBy`)을 남긴다. |
| `POST /api/yapp/reset` | `data.js`의 `SEED()`로 되돌린다. |

저장은 SQLite 표 `yapp_state` 한 줄에 JSON 한 덩어리로 한다. shifts·applicants·offers 표 나누기는 아직 하지 않았다.

비공개 입찰: `as`가 그 대타의 요청자, `owner`, 그 지원자 본인이 아닐 때는 지원자의 `offers`를 공개 조건(`shift.bonus`) 한 줄(`sealed: true`)로 바꿔서 준다. 그 결과 근무자 화면의 "최고 제안"과 상단 평균 시세는 남의 금액 대신 공개 조건으로 계산된다. 가린 값이 PUT으로 돌아와도 서버가 저장된 진짜 금액으로 되돌린다. `as`는 인증 없는 값이라 이 비공개는 데모 수준이다.
