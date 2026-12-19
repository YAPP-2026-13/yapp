// S03 대타 상세 · A02 경매 상세 (Claude) — 팀 피그마 프레임 34:292
import { store, totalOf, workHours, dealStage, myWorkerIds, extraOf } from '../store.js';
import { h, won, nav, fmtDate, fmtDateTime, fmtLeft } from '../ui.js';

export const title = '대타 상세';

export default function render(root, params) {
  const st = store.get();
  const r = st.requests.find((x) => x.id === params.get('id'));
  if (!r) {
    root.append(h('div', { class: 'empty' }, '대타 요청을 찾을 수 없어요.', h('div', { class: 'mt' }, h('button', { class: 'btn btn-sm', onclick: () => nav('s01') }, '홈으로'))));
    return;
  }
  const apps = st.applications.filter((a) => a.requestId === r.id && !a.declined);
  const mine = r.requesterId === st.me.id;
  const myApp = apps.find((a) => myWorkerIds(st).includes(a.workerId));
  const stage = dealStage(r, st);
  const ownerOk = apps.some((a) => a.ownerApproved === true) || ['approved', 'selected', 'agreed_deposit', 'confirmed', 'working', 'done', 'settled'].includes(stage);
  const left = fmtLeft(r.deadline);
  const closed = left === '마감' || ['confirmed', 'working', 'done', 'settled', 'canceled', 'expired'].includes(stage);
  const brk = Number(r.breakMin) || 0;
  const lock = h('span', { class: 'svg-icon', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>' });

  root.append(
    h('div', { class: 'placeholder', style: 'min-height:160px' }, '매장 사진 · 위치 지도'),
    h('div', { class: 'chips', style: 'margin-top:20px' },
      h('span', { class: 'chip' }, r.category),
      h('span', { class: 'chip chip-line' }, r.negotiable ? '협상 가능' : '조건 고정'),
      h('span', { class: 'chip chip-dark' }, closed ? '경매 마감' : `마감 ${left} 전`),
      h('span', { class: 'chip chip-line' }, '비공개 입찰'),
    ),
    h('h2', { style: 'margin:8px 0 2px;font-size:24px;font-weight:600;letter-spacing:-0.06em' }, r.shop),
    h('div', { class: 'muted' }, `${r.address || r.region || ''} · ${r.distanceKm ?? '-'}km`),
    h('div', { class: 'info-box', style: 'margin-top:20px' },
      h('div', { class: 'kv-title' }, '보상'),
      h('dl', { class: 'kv' },
        h('dt', null, '기본 급여'), h('dd', null, `${won(r.basePay)} · ${ownerOk ? '사업주 확정' : '사업주 확인 전'}`),
        h('dt', null, '최초 추가 보상'), h('dd', null, `+${won(r.extraPay)} · 요청자 지급`),
        h('dt', null, '총보상'), h('dd', null, `${won(totalOf(r))} (최초 조건 기준)`),
      ),
      h('div', { class: 'small muted', style: 'margin-top:12px' }, r.negotiable ? '희망 추가 보상을 제안할 수 있어요. 마감 전까지 다시 제안할 수 있어요.' : '조건이 고정된 요청이에요. 제시된 보상으로 지원할 수 있어요.'),
    ),
    h('div', { class: 'section-title' }, '경매 현황'),
    h('div', { class: 'stat-grid two' },
      h('div', { class: 'stat-box' }, h('span', { class: 'num' }, `${apps.length}명`), h('span', { class: 'stat-label' }, '지원자')),
      h('div', { class: 'stat-box' }, h('span', { class: 'num' }, closed ? '마감' : left), h('span', { class: 'stat-label' }, '경매 마감까지')),
    ),
    h('dl', { class: 'kv', style: 'margin-top:14px' },
      h('dt', null, '경매 마감'), h('dd', null, fmtDateTime(r.deadline) || '-'),
      h('dt', null, '근무 확정 기한'), h('dd', null, fmtDateTime(r.confirmBy) || `${fmtDateTime(`${r.date}T${r.start}`)} 전`),
    ),
    h('div', { class: 'row gap-sm small muted', style: 'margin-top:10px;align-items:flex-start' }, lock, h('span', null, '비공개 입찰이에요. 다른 지원자의 제안 금액과 개인정보는 볼 수 없어요.')),
    h('div', { class: 'section-title' }, '근무 정보'),
    h('dl', { class: 'kv' },
      h('dt', null, '근무일'), h('dd', null, fmtDate(r.date)),
      h('dt', null, '시간'), h('dd', null, `${r.start} – ${r.end}`),
      h('dt', null, '휴게'), h('dd', null, brk >= 60 ? `${brk / 60}시간` : `${brk}분`),
      h('dt', null, '업무'), h('dd', null, r.tasks || '-'),
      h('dt', null, '필요 경험'), h('dd', null, r.needExp || '-'),
      h('dt', null, '복장·준비물'), h('dd', null, r.notes || '-'),
      h('dt', null, '실근무'), h('dd', null, `${workHours(r.start, r.end, r.breakMin)}시간`),
    ),
  );

  const cta = h('div', { class: 'cta-bar' }, h('div', { class: 'cta-note' }, closed ? '경매가 마감됐어요' : `경매 마감까지 ${left} 남았어요`));
  const row = h('div', { class: 'btn-row' });
  if (mine) {
    row.append(
      h('button', { class: 'btn', onclick: () => nav('s09', { id: r.id }) }, '승인 링크 공유'),
      h('button', { class: 'btn btn-primary', onclick: () => nav('s07', { id: r.id }) }, `지원자 ${apps.length}명 보기`),
    );
  } else if (store.role === 'owner') {
    row.append(h('button', { class: 'btn btn-primary', onclick: () => nav('s10', { token: r.ownerToken }) }, '사업주 승인 화면 열기'));
  } else if (myApp) {
    const state = myApp.selected ? (myApp.agreed ? (['confirmed', 'working', 'done', 'settled'].includes(dealStage(r)) ? '낙찰 · 근무 확정' : '동의 완료 · 요청자 예치 대기') : '최종 선택됨 · 동의 필요')
      : myApp.declined ? '요청자가 이 제안을 거절했어요'
      : myApp.counterExtra != null ? `요청자 역제안 +${won(myApp.counterExtra)} · 내 응답 대기`
      : myApp.ownerApproved === true ? '사장님 승인 완료 · 요청자 선택 대기'
      : myApp.ownerApproved === false ? '사장님 미승인' : '사장님 승인 대기';
    cta.firstChild.textContent = `내 제안 +${won(extraOf(myApp))} · ${state}`;
    row.append(
      h('button', { class: 'btn', onclick: () => nav('s13', { tab: 'applied' }) }, '내 거래'),
      myApp.selected
        ? h('button', { class: 'btn btn-primary', onclick: () => nav('a06', { id: r.id }) }, '최종 낙찰 확인')
        : h('button', { class: 'btn btn-primary', disabled: myApp.ownerApproved === false || !!myApp.declined, onclick: () => nav('a05w', { id: r.id }) }, myApp.counterExtra != null ? '역제안 응답하기' : '보상 협상 보기'),
    );
  } else {
    row.append(
      h('button', { class: 'btn', disabled: closed, onclick: () => nav('s06', { id: r.id, extra: r.extraPay }) }, '제시된 보상으로 지원'),
      h('button', { class: 'btn btn-primary', disabled: closed || !r.negotiable, onclick: () => nav('s06', { id: r.id }) }, '보상 제안하기'),
    );
  }
  cta.append(row);
  root.append(cta);
}
