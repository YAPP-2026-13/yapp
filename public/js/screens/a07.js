// A07 경매 결과 (피그마 57:1023 · 57:1107 · 57:1144 · 57:1203) — 경매 워커 소유
//   a 낙찰 · 근무 확정 / b 유찰(지원자 없이 마감) / c 거래 만료(확정 기한 지남) / d 낙찰 실패(근무자, 다른 지원자에게 확정)
// 상태로 자동 선택하고, 시연용으로 ?v=a|b|c|d 로 고를 수 있다.
// 주소: #/a07?id=<요청 id>[&v=a|b|c|d]
// 비공개 입찰: d(근무자 화면)에는 내 제안만 보이고 다른 지원자 정보·금액은 쓰지 않는다.
import { store, extraOf, workerOf } from '../store.js';
import { h, won, nav, toast } from '../ui.js';
import {
  screen, badge, infoRow, checkStep, placeholder, ctaBar, button, myAppOf, isConfirmed, isPast, overlapOf,
  mdDay, mdDayTime, mdTime, plus, maskName, dongOf, confirmByOf,
} from '../auction.js';

export const title = '경매 결과';

const VARIANTS = ['a', 'b', 'c', 'd'];

// 이 거래의 당사자인지: 요청자 본인이거나, 최종 선택된 지원이 내 것일 때. (역할 전환 버튼과 상관없이)
function relation(r, st) {
  const mine = myAppOf(r.id, st);
  const sel = st.applications.find((a) => a.requestId === r.id && a.selected);
  const isRequester = r.requesterId === st.me.id;
  return { mine, sel, isRequester, party: isRequester || (!!mine && !!sel && sel.id === mine.id) };
}

function pickVariant(r, st) {
  const apps = st.applications.filter((a) => a.requestId === r.id);
  const { mine, sel, isRequester } = relation(r, st);
  if (!isRequester && mine && sel && sel.id !== mine.id) return 'd';
  if (isConfirmed(r)) return 'a';
  if (apps.filter((a) => !a.withdrawn).length === 0 && (isPast(r.deadline) || ['canceled', 'expired'].includes(r.status))) return 'b';
  if (isPast(confirmByOf(r)) || r.status === 'expired') return 'c';
  return null; // 아직 진행 중
}

// 요청 id가 없을 때 변형에 맞는 예시 요청을 고른다
function sampleRequest(v, st) {
  const reqs = st.requests;
  const appsOf = (r) => st.applications.filter((a) => a.requestId === r.id);
  if (v === 'a') return reqs.find(isConfirmed) || reqs[0];
  if (v === 'b') return reqs.find((r) => appsOf(r).length === 0) || reqs[0];
  if (v === 'd') return reqs.find((r) => myAppOf(r.id, st)) || reqs[0];
  return reqs.find((r) => r.requesterId === st.me.id && !isConfirmed(r)) || reqs[0];
}

export default function render(root, params) {
  const st = store.get();
  const forced = VARIANTS.includes(params.get('v')) ? params.get('v') : null;
  // id는 요청 id (지원서 id가 오면 그 요청으로)
  const pid = params.get('id');
  let r = st.requests.find((x) => x.id === pid) || st.requests.find((x) => x.id === st.applications.find((a) => a.id === pid)?.requestId);
  if (!r) r = sampleRequest(forced || 'a', st);
  if (!r) {
    screen(root, h('div', { class: 'au-empty' }, '경매를 찾을 수 없어요.', button('홈으로', () => nav('s01'), 'primary')));
    return;
  }
  let v = forced || pickVariant(r, st);
  // 비공개 입찰: 낙찰 화면(금액·근무자)은 당사자만. 진 지원자는 d(내 제안만), 그 밖의 사람은 금액 없는 안내.
  const rel = relation(r, st);
  if (v === 'a' && !rel.party) {
    if (rel.mine) v = 'd';
    else {
      screen(root, h('div', { class: 'au-empty' }, '이 경매는 마감됐어요. 다른 지원자의 정보와 제안 금액은 공개되지 않아요.', button('다른 경매 둘러보기', () => nav('s01'), 'primary')));
      return;
    }
  }
  if (!v) {
    const mine = myAppOf(r.id, st);
    screen(root, h('div', { class: 'au-empty' }, '아직 경매가 진행 중이에요.',
      mine ? button('보상 협상 보기', () => nav('a05w', { id: r.id }), 'primary') : button('지원자 목록 보기', () => nav('s07', { id: r.id }), 'primary')));
    return;
  }
  const view = { a: won_, b: unsold, c: expired, d: lost }[v];
  view(root, r, st);
}

// 공통 머리: 일러스트 자리 · 배지 · 제목 · 설명
function head(ph, badgeText, tone, titleText, lead) {
  return h('div', { class: 'au-result-head' },
    placeholder(ph),
    badge(badgeText, tone),
    h('h1', { class: 'au-h1-xl' }, titleText),
    lead ? h('p', { class: 'au-lead' }, lead) : null,
  );
}
const workLine = (r) => `${r.shop} · ${mdTime(`${r.date}T${r.start}`)}–${r.end}`;

// 다섯 가지 최종 낙찰 조건 (A06·A07 공통)
function conditions(r, app, st) {
  const approved = app?.ownerApproved === true;
  const selected = !!app?.selected;
  const agreed = !!app?.agreed;
  const paid = !!r.deposit?.paid;
  const noOverlap = !overlapOf(r, st);
  return [
    { ok: approved, title: '사업주의 근무 승인', sub: approved ? mdTime(app.approvedAt) : '승인 없음' },
    { ok: selected, title: '대타 요청자의 최종 선택', sub: selected ? mdTime(app.selectedAt) : '선택 없음' },
    { ok: agreed, title: '대타 지원자의 최종 동의', sub: agreed ? mdTime(app.agreedAt) : '응답 없음' },
    { ok: paid, title: '추가 보상 예치', sub: paid ? '' : '진행 안 됨 · 결제되지 않았어요' },
    { ok: noOverlap, title: '근무 시간 중복 확인', sub: noOverlap ? '' : '겹치는 확정 근무 있음' },
  ];
}

// A07-a 낙찰 · 근무 확정
function won_(root, r, st) {
  const apps = st.applications.filter((a) => a.requestId === r.id);
  const app = apps.find((a) => a.selected) || myAppOf(r.id, st) || apps[0];
  const w = app ? workerOf(app.workerId, st) : { name: '근무자' };
  const extra = app ? extraOf(app) : Number(r.extraPay) || 0;
  const conds = conditions(r, app, st);
  screen(root,
    head('축하 일러스트', '낙찰 · 근무 확정', 'strong', '메리 머니 크리스마스!', '크리스마스 근무가 확정됐어요. 근무 1시간 전에 알려드릴게요.'),
    h('div', { class: 'au-card', style: 'margin-top:24px' },
      h('div', { class: 'au-card-title' }, '확정된 거래'),
      infoRow('근무', workLine(r)),
      infoRow('근무자', maskName(w.name)),
      infoRow('요청자', maskName(r.requesterName || '요청자')),
      infoRow('기본 급여', `${won(r.basePay)} · 사업주 → 근무자`),
      infoRow('추가 보상', `${won(extra)} · ${r.deposit?.paid ? '예치 완료' : '예치 대기'}, 근무 후 지급`),
      infoRow('총보상', won((Number(r.basePay) || 0) + extra)),
    ),
    h('div', { class: 'au-card' },
      h('div', { class: 'au-card-title' }, `최종 낙찰 조건 ${conds.filter((c) => c.ok).length}/5`),
      h('div', { class: 'au-steps' }, conds.map((c) => checkStep(c.ok ? 'done' : 'pending', c.title))),
    ),
    h('p', { class: 'au-note', style: 'margin-top:16px' }, '이 경매의 다른 지원과 겹치는 시간의 제안은 자동으로 종료됐어요.'),
    ctaBar(null, h('div', { class: 'au-cta-stack au-cta-row' },
      button('내 거래 보기', () => nav('s13', { id: r.id }), 'primary'),
      button('채팅방 열기', () => nav('c02', { id: r.id }), 'secondary'),
    )),
  );
}

// A07-b 유찰
function unsold(root, r, st) {
  const apps = st.applications.filter((a) => a.requestId === r.id && !a.withdrawn);
  // 같은 업종으로 모집 중인 다른 경매의 공개 추가 보상 평균 (목록에 공개된 값만 쓴다)
  const peers = st.requests.filter((x) => x.id !== r.id && x.category === r.category && !isConfirmed(x));
  const pool = peers.length ? peers : st.requests.filter((x) => x.id !== r.id);
  const avg = pool.length ? Math.round(pool.reduce((s, x) => s + (Number(x.extraPay) || 0), 0) / pool.length / 1000) * 1000 : 0;
  screen(root,
    head('빈 상자 일러스트', '유찰', 'outline', '아직 대타를 찾지 못했어요.', `경매가 지원자 없이 마감됐어요 · ${mdDayTime(r.deadline)}`),
    h('div', { class: 'au-card', style: 'margin-top:24px' },
      h('div', { class: 'au-card-title' }, '마감된 경매'),
      infoRow('근무', workLine(r)),
      infoRow('최초 추가 보상', plus(r.extraPay)),
      infoRow('지원자', `${apps.length}명`),
    ),
    h('div', { class: 'au-box' },
      h('div', { class: 'au-card-title' }, '보상 조건을 변경해 다시 모집해 보세요.'),
      h('p', { class: 'au-help', style: 'margin-top:0' }, `${dongOf(r)} ${r.category} · 진행 중인 경매의 평균 추가 보상 ${plus(avg)} (가상 데이터)`),
    ),
    ctaBar(null, h('div', { class: 'au-cta-stack au-cta-row' },
      button('조건 바꿔 다시 등록하기', () => nav('s04', { from: r.id }), 'primary'),
      button('대타 요청 닫기', () => {
        store.set((s) => {
          const R = s.requests.find((x) => x.id === r.id);
          if (R && !isConfirmed(R)) R.status = 'canceled';
        });
        toast('대타 요청을 닫았어요');
        nav('s13', { tab: 'registered' });
      }, 'secondary'),
    )),
  );
}

// A07-c 거래 만료
function expired(root, r, st) {
  const apps = st.applications.filter((a) => a.requestId === r.id);
  // 가장 멀리 간 지원 하나로 조건을 보여 준다 (선택 > 승인 > 그 밖)
  const app = apps.find((a) => a.selected) || apps.find((a) => a.ownerApproved === true) || apps[0];
  const conds = conditions(r, app, st);
  screen(root,
    head('모래시계 일러스트', '거래 만료', 'outline', '확정 기한이 지나 거래가 만료됐어요', `${mdDayTime(confirmByOf(r))}까지 낙찰 조건이 모두 채워지지 않았어요.`),
    h('div', { class: 'au-card', style: 'margin-top:24px' },
      h('div', { class: 'au-card-title' }, `최종 낙찰 조건 ${conds.filter((c) => c.ok).length}/5`),
      h('div', { class: 'au-steps' }, conds.map((c) => checkStep(c.ok ? 'done' : 'pending', c.title, c.sub))),
    ),
    ctaBar(null, h('div', { class: 'au-cta-stack au-cta-row' },
      button('다시 등록하기', () => nav('s04', { from: r.id }), 'primary'),
      button('내 거래 보기', () => nav('s13', { id: r.id }), 'secondary'),
    )),
  );
}

// A07-d 낙찰 실패 · 근무자 (내 제안만 보여 준다)
function lost(root, r, st) {
  const app = myAppOf(r.id, st);
  screen(root,
    head('일러스트', '낙찰 실패', 'outline', '이번 근무는 다른 지원자에게 확정됐어요.', `${r.shop} · ${mdDay(r.date)} ${r.start}–${r.end}`),
    h('div', { class: 'au-card', style: 'margin-top:24px' },
      h('div', { class: 'au-card-title' }, '내 제안'),
      infoRow('마지막 제안', app ? plus(extraOf(app)) : '-'),
      infoRow('상태', '제안 종료'),
      h('p', { class: 'au-note' }, '다른 지원자의 정보와 제안 금액은 공개되지 않아요.'),
    ),
    h('div', { class: 'au-box' },
      h('div', { class: 'au-card-title' }, '먼저 제안받아 보세요'),
      h('p', { class: 'au-help', style: 'margin:0 0 12px' }, '근무 가능 시간을 등록하면 사장님이나 대타가 필요한 알바생이 먼저 근무를 제안해요.'),
      button('근무 가능 시간 등록', () => nav('s05'), 'secondary', { class: 'au-btn au-btn-secondary au-btn-block' }),
    ),
    ctaBar(null, button('다른 경매 둘러보기', () => nav('s01'), 'primary')),
  );
}
