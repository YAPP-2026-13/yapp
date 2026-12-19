// S03 대타 상세 (Claude)
import { store, totalOf, hourlyOf, workHours, dealStage, stageLabel, myWorkerIds } from '../store.js';
import { h, won, nav, fmtDate, fmtDateTime } from '../ui.js';

export const title = '대타 상세';

export default function render(root, params) {
  const st = store.get();
  const r = st.requests.find((x) => x.id === params.get('id'));
  if (!r) {
    root.append(h('div', { class: 'empty' }, '대타 요청을 찾을 수 없어요.', h('div', { class: 'mt' }, h('button', { class: 'btn btn-sm', onclick: () => nav('s01') }, '홈으로'))));
    return;
  }
  const apps = st.applications.filter((a) => a.requestId === r.id);
  const mine = r.requesterId === st.me.id;
  const myApp = apps.find((a) => myWorkerIds(st).includes(a.workerId));
  const stage = dealStage(r, st);
  const ownerOk = apps.some((a) => a.ownerApproved === true) || ['approved', 'selected', 'agreed_deposit', 'confirmed', 'working', 'done', 'settled'].includes(stage);

  root.append(
    h('div', { class: 'card' },
      h('div', { class: 'chips' },
        h('span', { class: 'chip' }, r.category),
        r.urgent ? h('span', { class: 'chip chip-red' }, '급구') : null,
        r.negotiable ? h('span', { class: 'chip chip-green' }, '보상 협상 가능') : h('span', { class: 'chip chip-gray' }, '조건 고정'),
        h('span', { class: 'chip chip-yellow' }, stageLabel(stage)),
      ),
      h('h2', { style: 'margin:8px 0 2px' }, r.shop),
      h('div', { class: 'muted small' }, r.address),
    ),
    h('div', { class: 'card' },
      h('div', { class: 'stat-grid' },
        h('div', { class: 'stat-box' }, h('div', { class: 'stat-label' }, '기본 급여'), h('div', { class: 'num' }, won(r.basePay)), h('div', { class: 'tiny faint' }, ownerOk ? '사업주 확인' : '사업주 확인 전')),
        h('div', { class: 'stat-box' }, h('div', { class: 'stat-label' }, '추가 보상'), h('div', { class: 'num red' }, won(r.extraPay)), h('div', { class: 'tiny faint' }, '요청자 지급')),
        h('div', { class: 'stat-box' }, h('div', { class: 'stat-label' }, '총보상'), h('div', { class: 'num' }, won(totalOf(r))), h('div', { class: 'tiny faint' }, `시급 ${won(hourlyOf(r))}`)),
      ),
      h('div', { class: 'tiny faint mt-sm' }, '사업주와 협의되지 않은 급여는 확정 정보가 아니에요. 추가 보상은 경매로 바뀔 수 있어요.'),
    ),
    h('div', { class: 'card' },
      h('dl', { class: 'kv' },
        h('dt', null, '근무 일시'), h('dd', null, `${fmtDate(r.date)} ${r.start}–${r.end}`),
        h('dt', null, '휴게·실근무'), h('dd', null, `휴게 ${r.breakMin || 0}분 · ${workHours(r.start, r.end, r.breakMin)}시간`),
        h('dt', null, '업무 내용'), h('dd', null, r.tasks || '-'),
        h('dt', null, '필요 경험'), h('dd', null, r.needExp || '-'),
        h('dt', null, '기타'), h('dd', null, r.notes || '-'),
        h('dt', null, '모집 마감'), h('dd', null, fmtDateTime(r.deadline)),
        h('dt', null, '지원자'), h('dd', null, `${apps.length}명`),
      ),
    ),
  );

  const cta = h('div', { class: 'bottom-cta btn-row' });
  if (mine) {
    cta.append(
      h('button', { class: 'btn', onclick: () => nav('s09', { id: r.id }) }, '승인 링크 공유'),
      h('button', { class: 'btn btn-primary', onclick: () => nav('s07', { id: r.id }) }, `지원자 ${apps.length}명 보기`),
    );
  } else if (store.role === 'owner') {
    cta.append(h('button', { class: 'btn btn-primary', onclick: () => nav('s10', { token: r.ownerToken }) }, '사업주 승인 화면 열기'));
  } else if (myApp) {
    cta.append(
      h('button', { class: 'btn', onclick: () => nav('s13', { tab: 'applied' }) }, '내 지원 상태'),
      h('button', { class: 'btn btn-primary', onclick: () => nav('s06', { id: r.id }) }, '제안 다시 보내기'),
    );
  } else {
    cta.append(h('button', { class: 'btn btn-primary btn-block', onclick: () => nav('s06', { id: r.id }) }, '지원하고 보상 제안하기'));
  }
  root.append(cta);
}
