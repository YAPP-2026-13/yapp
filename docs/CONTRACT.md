# 화면 작업 계약 (워커 3명 공통)

세 에이전트(Claude, Codex, Antigravity)가 **같은 워크스페이스에서 동시에** 작업한다. 서로 다른 파일만 만지고, 아래 규칙을 지킨다. 기준 문서는 `docs/PRD.md`.

## 스택 (고정)
- Node.js + Express. `npm start` → `node server.js` → `http://localhost:3000`
- 프론트는 빌드 없는 바닐라 JS SPA (ES 모듈). 해시 라우터: `#/s01`, `#/s03?id=r1`
- 모바일 우선(최대 폭 430px 가운데 정렬). 한국어 UI.
- 데이터는 목업 + `localStorage`. 실제 결제·로그인·서버 저장 없음.
- 글꼴은 Pretendard(OFL, CDN). 외부 이미지·캐릭터·음원 쓰지 않음(상업적 이용 조건). 아이콘은 이모지나 인라인 SVG.
- 디자인: 차분한 다크 그라파이트 배경 + 포인트 색 하나(크리스마스 레드 #E5484D) + 보조 초록 #30A46C. 거래소 느낌(숫자 강조, 시세 칩)은 보조로만.

## 파일 소유 (자기 파일만 만들고 고친다)
| 소유 | 파일 |
|---|---|
| **Claude (셸)** | `package.json`, `server.js`, `public/index.html`, `public/js/app.js`(라우터·하단 탭·역할 전환), `public/js/store.js`, `public/js/ui.js`, `public/css/style.css`, `public/js/screens/s01.js s02 s03 s04 s07 s08 s09 s11 s12 s13` |
| **Codex** | `public/js/screens/s05.js s06.js s10.js s14.js s15.js` (+ 필요하면 `public/css/codex.css`) |
| **Antigravity** | `public/js/screens/s16.js s17.js s18.js s19.js s20.js s21.js s22.js s23.js s24.js` (+ 필요하면 `public/css/antigravity.css`) |

- 남의 파일이 필요하면 고치지 말고, 자기 파일 안에서 해결하거나 보고에 적는다.
- `store.js`에 필요한 함수가 없으면 자기 화면 파일 안에 작은 헬퍼를 둔다.
- 커밋은 자기 파일만 `git add <경로>`로. `git add -A` 금지. 다른 사람 커밋과 겹치면 `git pull --rebase` 대신 그냥 다시 커밋(같은 브랜치·같은 폴더라 pull 불필요).

## 화면 모듈 규칙
```js
// public/js/screens/s06.js
import { store } from '../store.js';
import { h, won, nav, toast } from '../ui.js';
export const title = '대타 지원';
export default function render(root, params) {
  // root: 화면 영역 element (비워져서 들어옴), params: URLSearchParams 객체
  root.innerHTML = `...`;
}
```
- `app.js`는 `s01`~`s24` 24개를 모두 import한다. 시작 시 Claude가 24개 파일을 모두 "준비 중" 스텁으로 만들어 둔다. Codex·Antigravity는 자기 스텁을 덮어쓴다(스텁이 아직 없으면 그냥 새로 만든다).
- 화면 이동은 `nav('s07', { id: 'r1' })` → `location.hash = '#/s07?id=r1'`.

## store.js API (Claude가 이 모양으로 만든다; 다른 워커는 이걸 믿고 코딩)
```js
store.get()                      // 전체 상태 객체
store.set(fn)                    // fn(state) 로 고친 뒤 저장·화면 다시 그림
store.reset()                    // 목업 초기값으로
store.role                       // 'requester' | 'worker' | 'owner'  (store.setRole(r))
```
상태 모양:
```js
{
  me: { id:'u1', name:'김솔로', ... },
  requests: [ { id:'r1', shop:'스타벅스 아님 카페 A', address, category:'카페', date:'2026-12-25',
                start:'18:00', end:'22:00', breakMin:30, tasks, needExp, basePay:75000,
                extraPay:20000, negotiable:true, deadline:'2026-12-24T18:00', notes,
                status:'recruiting', ownerToken:'own-r1', requesterId:'u2' } ],
  applications: [ { id:'a1', requestId:'r1', workerId:'w1', proposedExtra:30000, message,
                    ownerApproved:null|true|false, selected:false, agreed:false } ],
  workers: [ { id:'w1', name, region, radiusKm, categories:['카페'], expYears, certs:[],
               slots:['2026-12-25T18','2026-12-25T19'], minHours:2, minHourly:12000,
               mode:'normal'|'standby'|'both', arriveMin:30, trust:4.8, public:true } ],
  offers: [ { id:'o1', workerId:'w1', fromId, fromRole:'owner'|'requester', pay, hours, message, status } ],
  standby: [ { id:'sb1', workerId, start, end, region, arriveMin, standbyPay, hourly, maxHours, status } ],
  standbyOffers: [ { id, standbyId, ownerShop, standbyPay, hourly, callRule, status } ],
  emergencies: [ { id:'e1', shop, task, start, end, arriveMin, respondMin, basePay, urgentExtra, status } ],
  notifications: [ { id, to, text, at, read } ]
}
```
- 금액 표시는 `won(75000)` → `75,000원`. 총보상 = 기본 급여 + 추가 보상.
- 기본 급여는 최저임금(2026년 시급 10,320원) 아래로 입력 못 하게 막는다.
- 거래 상태 이름은 PRD 7절을 따른다.

## 완료 기준
- `npm install && npm start` 후 브라우저에서 자기 화면이 오류 없이 열리고, 목업 데이터로 버튼이 다음 화면까지 이어진다.
- 끝나면 바뀐 파일 목록과 확인 방법을 보고한다.
