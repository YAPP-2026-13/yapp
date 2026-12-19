# AGENTS.md: yapp 프런트를 SOLO SQLite 서버에 붙이는 작업

자세한 설명은 같은 폴더의 `README.md`에 있다. 이 파일은 AI 코딩 도구가 순서대로 따라 할 요약이다.

- `<REPO>`: 이 저장소 루트(`integrations/`의 상위 폴더).
- `<SITE>`: 지금 사이트의 `index.html`, `app.js`, `data.js`, `styles.css`가 있는 폴더.

## 지킬 것

- 화면 코드, 문구, `data.js`, `styles.css`는 고치지 않는다. `app.js`에는 `patches/app.js.patch`만 적용한다.
- 고치기 전에 `app.js`를 `app.js.bak`으로 복사한다.
- 비밀값은 필요 없다. 새로 만들지 않는다.
- Node 24 이상이 필요하다(`node:sqlite`). 먼저 `node --version`을 확인한다.

## 순서

```bash
# 1) 패치 (실패하면 README 3-1의 손으로 넣는 방법을 따른다)
cd <SITE> && cp app.js app.js.bak
git apply --check <REPO>/integrations/yapp/patches/app.js.patch && git apply <REPO>/integrations/yapp/patches/app.js.patch
# 2) index.html 의 /app.js?v= 값을 새 값으로 바꾼다 (캐시 회피)
# 3) data.js 맞추기: 서버가 같은 SEED 를 쓰게 한다
cp <SITE>/data.js <REPO>/integrations/yapp/data.js
# 4) 서버
cd <REPO> && npm install && PORT=3000 npm start
# 5) /api/ 를 http://127.0.0.1:3000 으로 넘기는 프록시 규칙 추가 (경로 유지). 예시는 README 4절
#    정적 서버가 없으면: YAPP_PORT=8080 API_ORIGIN=http://127.0.0.1:3000 node integrations/yapp/serve.mjs
```

`npm run seed`는 하지 않는다. yapp 데이터는 첫 GET 때 `data.js`로 채워진다. 처음 상태로 되돌리려면 `curl -X POST http://127.0.0.1:3000/api/yapp/reset`을 쓴다.

## 확인 (모두 통과해야 끝)

```bash
node integrations/yapp/check-api.mjs http://127.0.0.1:3000      # PASS 8줄, "모두 통과", 종료 코드 0
node integrations/yapp/check-api.mjs https://yapp.daeheekim.dev  # 프록시 뒤에서도 같아야 한다
```

브라우저 확인은 localStorage가 따로인 창 두 개로 한다. README 5-2와 5-3을 따른다.
- 창 A(이준호)가 지원하면 창 B(박민지)에서 새로고침했을 때 보인다.
- 남의 금액(최서연 30,000원, 김도윤 40,000원)은 보이지 않는다.
- 두 창 모두 콘솔 오류가 0개다.

## 되돌리기

```bash
cd <SITE> && cp app.js.bak app.js    # 또는 git apply -R <REPO>/integrations/yapp/patches/app.js.patch
```

그다음 프록시의 `/api/` 규칙을 지우고 `npm start`를 끈다.
