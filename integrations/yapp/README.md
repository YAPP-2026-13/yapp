# yapp 프런트를 SOLO SQLite 서버에 임시로 붙이기

이 문서는 사람과 AI 코딩 도구가 그대로 따라 할 수 있게 썼다. 명령은 저장소 루트(이 `integrations/` 폴더의 상위 폴더)에서 실행한다. 경로 중 `<SITE>`는 지금 yapp.daeheekim.dev에서 `index.html`, `app.js`, `data.js`, `styles.css`를 내보내는 폴더이고, `<REPO>`는 이 저장소를 받은 폴더다.

## 1. 목적

yapp 프런트는 지금 모든 데이터를 브라우저 localStorage 한 곳에만 둔다. 그래서 두 사람이 다른 기기에서 열면 서로의 지원·제안이 보이지 않는다. 이 묶음은 `app.js`의 저장 부분에 서버 동기화를 붙이고, 같은 모양(`window.SEED()` 모양)의 state를 이 저장소의 Node 서버가 SQLite에 저장하게 한다.

바뀌는 것:
- `app.js`: `save()` 한 줄을 고치고, 그 아래에 동기화 블록 하나를 더한다(`patches/app.js.patch`, 약 50줄). 다른 화면 코드는 그대로다.
- 서버: `GET/PUT /api/yapp/state`, `POST /api/yapp/reset`이 생긴다(`server/routes/yapp.js`). 데이터는 `data/solo.db`의 `yapp_state` 표에 저장된다.

안 바뀌는 것:
- 화면, 문구, 흐름, `data.js`, `styles.css`.
- 서버가 없거나 `/api`가 JSON으로 답하지 않으면 지금처럼 localStorage만 쓴다.
- 역할(박민지·이준호·사장님) 선택은 브라우저마다 따로 둔다. 서버로 보내지 않는다.

## 2. 필요 조건

- Node 24 이상. 서버가 내장 모듈 `node:sqlite`를 쓴다. `node --version`으로 확인한다.
- 의존성은 `express` 하나다. `npm install`로 설치한다. 네이티브 빌드는 없다.
- 포트: API 서버 3000(`PORT`로 바꿈), 프런트 중계 8080(`YAPP_PORT`로 바꿈, `serve.mjs`를 쓸 때만).
- 비밀값은 없다. `.env`도 필요 없다.

## 3. 적용 순서

### 3-1. app.js 패치 (권장)

`<SITE>`에서 실행한다. `git apply`는 `<SITE>`가 git 저장소가 아니어도 된다.

```bash
cd <SITE>
cp app.js app.js.bak
git apply --check <REPO>/integrations/yapp/patches/app.js.patch && git apply <REPO>/integrations/yapp/patches/app.js.patch
# git 이 없으면: patch -p1 < <REPO>/integrations/yapp/patches/app.js.patch
```

`--check`가 실패하면 `app.js`가 이 패치를 만든 판과 다르다는 뜻이다. 패치를 만든 원본은 `integrations/yapp/app.orig.js`에 있다. 이때는 아래처럼 손으로 넣는다.

1. `function save() { localStorage.setItem(KEY, JSON.stringify(state)); }`를 `function save() { localStorage.setItem(KEY, JSON.stringify(state)); sync.push(); }`로 바꾼다.
2. 바로 아래에 `patches/app.js.patch`의 `// 서버 동기화 (선택)`부터 `})();`까지 `+` 줄을 그대로 넣는다.
3. 이 블록은 `KEY`, `state`, `SEED`, `render`, `toast`만 쓴다. 새 `app.js`에도 이 이름들이 있는지 확인한다.

대안: `<SITE>`의 `app.js`가 `integrations/yapp/app.orig.js`와 같다면(`git diff --no-index`로 확인), `integrations/yapp/app.js`로 통째로 바꿔도 된다.

### 3-2. index.html 캐시 값

`index.html`의 `<script src="/app.js?v=...">`에서 `v=` 값을 아무 새 값으로 바꾼다. 그래야 브라우저와 CDN이 옛 `app.js`를 쓰지 않는다.

`patches/index.html.patch`는 이 묶음을 만들 때 받은 `index.html`에만 필요했다. 그 `index.html`은 `app.js`와 판이 달라서 `#ticker`가 없고 `#persona`가 `<select>`가 아니었다. 그래서 원본 그대로도 첫 화면에서 `TypeError: Cannot set properties of null (setting 'innerHTML')`가 났다. 지금 쓰는 `index.html`과 `app.js`가 서로 맞으면 이 패치는 적용하지 않는다.

### 3-3. data.js 맞추기

서버는 처음 GET 때 `integrations/yapp/data.js`의 `SEED()`로 데이터를 채운다. `<SITE>/data.js`가 이 파일과 다르면 둘 중 하나를 한다. 특히 `version`이 다르면 브라우저가 서버 응답을 받지 않고 localStorage만 쓴다.

```bash
cp <SITE>/data.js <REPO>/integrations/yapp/data.js
# 또는 서버를 켤 때 경로를 알려 준다: YAPP_DATA_JS=<SITE>/data.js PORT=3000 npm start
```

## 4. 실행

```bash
cd <REPO>
npm install
PORT=3000 npm start
# Windows PowerShell: $env:PORT=3000; npm start
```

- `npm run seed`는 하지 않아도 된다. 그 명령은 SOLO 화면용 표만 다시 채우고 `yapp_state`는 건드리지 않는다.
- 다른 DB 파일을 쓰려면 `SOLO_DB=<경로>`를 함께 준다. 기본은 `<REPO>/data/solo.db`다.
- 데모 데이터를 처음으로 되돌리기: `curl -X POST http://127.0.0.1:3000/api/yapp/reset`

프런트를 내보내는 방법은 둘 중 하나를 고른다.

(가) 지금 정적 서버를 그대로 두고 `/api/`만 API 서버로 넘긴다. 경로를 자르지 않는다(`/api/yapp/state` 그대로 전달).

```nginx
location /api/ { proxy_pass http://127.0.0.1:3000; }
```

```caddy
yapp.daeheekim.dev {
  handle /api/* { reverse_proxy 127.0.0.1:3000 }
  handle { root * <SITE>; file_server }
}
```

```yaml
# Cloudflare Tunnel (cloudflared config.yml): /api 규칙을 먼저 둔다
ingress:
  - hostname: yapp.daeheekim.dev
    path: ^/api/
    service: http://localhost:3000
  - hostname: yapp.daeheekim.dev
    service: http://localhost:<지금 정적 서버 포트>
  - service: http_status:404
```

(나) 정적 서버가 없으면 `serve.mjs`를 쓴다. 이 스크립트는 `integrations/yapp/`의 네 파일을 루트(`/`)로 내보내고 `/api/*`는 API 서버로 넘긴다. 그러므로 3-1~3-3을 `<SITE>`가 아니라 `integrations/yapp/`의 파일에 적용한다(이 폴더의 `app.js`는 이미 패치되어 있다).

```bash
YAPP_PORT=8080 API_ORIGIN=http://127.0.0.1:3000 node integrations/yapp/serve.mjs
# 그리고 터널이나 프록시를 http://localhost:8080 으로 향하게 한다
```

## 5. 확인 절차

### 5-1. API (데이터를 바꾸지 않는 자기 확인)

```bash
node integrations/yapp/check-api.mjs http://127.0.0.1:3000
node integrations/yapp/check-api.mjs https://yapp.daeheekim.dev   # 프록시까지 확인
```

기대 출력은 `PASS` 8줄과 `모두 통과`이고, 종료 코드는 0이다. 확인하는 내용은 아래와 같다.
- `GET /api/yapp/state?as=owner`가 200으로 `{ rev, version, savedAt, savedBy, state }`를 준다. `state`에는 `personaId`가 없다.
- 남(`as=__nobody__`)에게는 모든 지원자의 `offers`가 `[{ "by": "worker", "bonus": <공개 조건>, "at": ..., "sealed": true }]` 한 줄로 가려진다.
- 같은 값을 PUT하면 200 `unchanged: true`이고 rev가 그대로다. 옛 rev면 409 `stale_rev`, 다른 version이면 409 `version_mismatch`이고 둘 다 최신 state를 함께 준다.

curl로 직접 볼 때는 이렇게 한다.

```bash
curl -s "http://127.0.0.1:3000/api/yapp/state?as=junho"
# 기대: {"rev":1,"version":3,"savedAt":"...","savedBy":"seed","state":{"version":3,"users":{...},"shifts":[...]...}}
# seed 그대로라면 shifts[0].applicants[0].offers 는 [{"by":"worker","bonus":20000,...,"sealed":true}] (서연의 진짜 금액 30000 이 가려짐)
curl -s "http://127.0.0.1:3000/api/yapp/state?as=minji"
# 기대: 같은 자리에 [{"by":"worker","bonus":30000,"at":"2026-12-19T09:12"}] (요청자 본인은 보임)
```

### 5-2. 브라우저 두 개로 동기화

localStorage가 따로인 브라우저 두 개를 쓴다. 다른 브라우저 둘, 또는 일반 창과 시크릿 창이면 된다.

1. 두 창에서 사이트를 연다. 개발자 도구 콘솔을 열어 둔다.
2. 창 A: 위쪽 역할 선택에서 `이준호 · 근무자`를 고른다. `스노우볼 커피 성수점`을 열고 `지원하고 보상 제안하기`를 누른다. 금액을 33,000원으로 맞추고 `지원하기`를 누른다.
3. 창 B: 역할은 `박민지 · 요청자`(기본값)로 둔다. 새로고침하고 `스노우볼 커피 성수점`을 연다. `지원 3명`과 `이준호`, `33,000원`이 보여야 한다. 새로고침하지 않아도 5초 안에 바뀐다.
4. 창 B: 지원자 표의 `이준호`를 누르고 역제안 31,000원을 보낸다.
5. 창 A: 새로고침하면 `역제안` 안내와 `31,000원`이 보여야 한다.
6. 두 창 콘솔에 빨간 오류가 0개여야 한다.

### 5-3. 비공개 입찰

- 창 A(이준호): `스노우볼 커피 성수점`에서 최서연의 `30,000원`이 어디에도 보이지 않아야 한다.
- 창 B(박민지): 남의 요청인 `루돌프 베이커리 홍대`에서 김도윤의 `40,000원`이 보이지 않아야 한다.
- 창 A에서 역할을 `박민지 · 요청자`로 바꾸면, 새로고침하지 않아도 `스노우볼 커피 성수점`에 최서연의 `30,000원`이 보여야 한다.
- 남에게 간 알림의 금액은 `(비공개)`로 바뀌어 온다.

## 6. 되돌리기

```bash
cd <SITE>
git apply -R <REPO>/integrations/yapp/patches/app.js.patch   # 또는: cp app.js.bak app.js
```

그다음 프록시의 `/api/` 규칙을 지우고, API 서버(`npm start`)를 끈다. 서버 데이터는 `data/solo.db`의 `yapp_state` 표 한 줄뿐이다. 브라우저에는 localStorage 키 `solo-exchange-state:rev`가 하나 더 남지만 원래 `app.js`는 이 키를 읽지 않는다.

## 7. 알려진 한계

- 저장은 `yapp_state` 표 한 줄에 state 전체를 JSON 한 덩어리로 한다. shifts·applicants·offers 표 나누기는 하지 않았다.
- 충돌은 state 전체의 rev 하나로 판단한다. 두 사람이 몇 초 안에 함께 저장하면 늦은 쪽이 409를 받는다. 그쪽 화면은 서버 값으로 맞춰지고 "다른 화면에서 먼저 바뀌어 최신 상태로 맞췄어요"가 뜨는데, 방금 한 동작은 저장되지 않으니 다시 해야 한다.
- 비공개 입찰은 `?as=<역할>`로 판단한다. 인증이 없으므로 데모 수준의 비공개다. 가려진 지원자는 근무자 화면의 "최고 제안"과 위쪽 평균 시세에서 공개 조건(`bonus`)으로 계산된다.
- 동기화는 처음 실패하면(서버 없음, 404, JSON 아님, version 다름) 그 페이지에서 꺼진다. 서버를 켠 뒤에는 새로고침해야 다시 붙는다. 꺼진 상태에서는 페이지를 열 때마다 콘솔에 실패한 요청 한 줄(404 또는 502)이 남는다.
- 서버가 꺼져 있을 때 localStorage에만 한 변경은, 서버가 다시 켜진 뒤 새로고침하면 서버 값으로 덮인다.
- 시트(아래에서 올라오는 창)가 열려 있거나 입력 칸에 커서가 있을 때는 서버 값을 받지 않는다. 닫은 뒤 5초 안에 받는다.
- 이 패치는 2026-12-19에 받은 `app.js`(`app.orig.js`)로 만들고 확인했다. 그 뒤 사이트가 530을 돌려줘서 더 새로운 판과는 맞춰 보지 못했다.

## 8. 문제 해결

| 증상 | 원인 | 할 일 |
| --- | --- | --- |
| 콘솔에 `GET /api/yapp/state 404` 또는 `502`가 뜨고 두 창이 동기화되지 않는다 | `/api/`가 API 서버로 가지 않는다 | 프록시 규칙과 `npm start`가 켜져 있는지 본다. `node integrations/yapp/check-api.mjs https://<사이트>`로 확인한다. |
| API 확인은 통과하는데 화면이 서버 값으로 바뀌지 않는다 | `<SITE>/data.js`와 서버가 읽는 `data.js`의 `version`이 다르다 | 3-3대로 `data.js`를 맞추고 서버를 다시 켠 뒤 새로고침한다. |
| 첫 화면이 비고 콘솔에 `Cannot set properties of null (setting 'innerHTML')`이 뜬다 | `index.html`과 `app.js`의 판이 다르다(`#ticker`나 `select#persona`가 없다) | 서로 맞는 `index.html`과 `app.js`를 쓰거나 `patches/index.html.patch`를 적용한다. |
| `npm start`에서 `No such built-in module: node:sqlite`가 뜬다 | Node가 24보다 낮다 | Node 24 이상으로 올린다. |
| `EADDRINUSE` | 포트가 이미 쓰이고 있다 | `PORT=3001 npm start`처럼 다른 포트를 쓰고, 프록시도 같이 바꾼다. |

## 파일

| 파일 | 내용 |
| --- | --- |
| `patches/app.js.patch` | `app.orig.js` → `app.js` 차이(동기화 블록) |
| `patches/index.html.patch` | 받은 `index.html`이 `app.js`와 맞지 않을 때만 쓰는 수정 |
| `app.js` | 패치를 적용한 `app.js` |
| `app.orig.js` | 패치를 만든 원본 `app.js` |
| `index.html`, `data.js`, `styles.css` | 받은 사이트 파일(`index.html`은 위 패치를 적용한 상태) |
| `serve.mjs` | 정적 파일과 `/api` 중계를 함께 하는 작은 서버 |
| `check-api.mjs` | 데이터를 바꾸지 않는 API 자기 확인 |
| `AGENTS.md`, `CLAUDE.md` | AI 코딩 도구용 짧은 안내 |
| `../../server/routes/yapp.js` | API 구현 |
