// S25 노동 시세판: 확정·완료된 거래만 슬롯별로 묶어 최근 체결가·평균 총보상·건수를 보여 준다.
// 사용자 결정(12-19): 입찰은 피그마대로 비공개, 호가창(개별 제안 금액)은 쓰지 않는다. 피그마 WF 스타일.
import { store, totalOf, dealStage } from '../store.js';
import { won, nav } from '../ui.js';

export const title = '노동 시세판';

const CSS_HREF = './css/antigravity.css';

function ensureCss() {
  if (!document.querySelector('link[href*="antigravity.css"]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = CSS_HREF;
    link.setAttribute('data-ag-css', '1');
    document.head.appendChild(link);
  }
}

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const DONE_STAGES = ['confirmed', 'working', 'done', 'settled'];

// 목업: 오늘 앞서 확정된 거래(새것부터). 시연에서 표가 비지 않게 쓴다.
const HISTORY = [
  { slot: '12/24 18-22시 · 카페 · 마포', totals: [101000, 100000, 102000, 99000, 98000] },
  { slot: '12/25 18-22시 · 음식점 · 성수', totals: [114000, 112000, 111000, 109000, 110000] },
  { slot: '12/25 12-18시 · 판매 · 강남', totals: [108000, 109000, 107000, 106000] },
];

const slotOf = (r) => {
  const [, m, d] = String(r.date || '').split('-');
  const h = (t) => Number(String(t || '').slice(0, 2));
  return `${Number(m)}/${Number(d)} ${h(r.start)}-${h(r.end)}시 · ${r.category} · ${String(r.region || '').replace(/구$/, '')}`;
};

// 확정·완료 거래만: 요청 단계가 근무 확정 이후인 것 (선택된 지원자의 금액, 없으면 요청 금액)
function confirmedTrades(state) {
  return (state.requests || [])
    .filter((r) => DONE_STAGES.includes(dealStage(r, state)))
    .map((r) => {
      const sel = (state.applications || []).find((a) => a.requestId === r.id && a.selected);
      return { slot: slotOf(r), total: totalOf(r, sel ? (sel.counterExtra ?? sel.proposedExtra) : undefined) };
    });
}

export default function render(root) {
  ensureCss();
  const state = store.get() || {};

  const bySlot = new Map(HISTORY.map((h) => [h.slot, [...h.totals]]));
  for (const t of confirmedTrades(state)) {
    bySlot.set(t.slot, [t.total, ...(bySlot.get(t.slot) || [])]);
  }
  const rows = [...bySlot.entries()].map(([slot, totals]) => {
    const avg = totals.reduce((a, b) => a + b, 0) / totals.length;
    const diff = totals.length > 1 ? totals[0] - totals[1] : 0;
    return { slot, last: totals[0], avg, count: totals.length, diff };
  }).sort((a, b) => b.count - a.count);

  const all = [...bySlot.values()].flat();
  const allAvg = all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0;

  root.innerHTML = `
    <div class="ag-wrap">
      <div class="ag-page-head">
        <div>
          <h2 class="ag-page-title">노동 시세판</h2>
          <p class="ag-page-desc">확정·완료된 거래만 모아 보여 줘요. 진행 중인 제안 금액은 공개하지 않아요.</p>
        </div>
      </div>

      <div class="ag-card">
        <div class="ag-kpi-grid">
          <div class="ag-kpi"><span class="ag-kpi-label">평균 총보상</span><span class="ag-kpi-val ag-num">${won(allAvg)}</span></div>
          <div class="ag-kpi"><span class="ag-kpi-label">오늘 확정 거래</span><span class="ag-kpi-val ag-num">${all.length}건</span></div>
        </div>
      </div>

      <div class="ag-section-label"><span>슬롯별 체결가</span><span>확정·완료만 집계</span></div>
      <div class="ag-card ag-list">
        <div class="ag-table-head">
          <span>시간 · 업종 · 지역</span>
          <span>최근 체결가</span>
          <span>평균 총보상</span>
          <span>건수</span>
        </div>
        ${rows.map((r) => `
          <div class="ag-table-row">
            <span class="ag-list-title">${esc(r.slot)}</span>
            <span class="ag-num"><strong>${won(r.last)}</strong>${r.diff ? `<small class="ag-list-sub">${r.diff > 0 ? '▲' : '▼'}${won(Math.abs(r.diff))}</small>` : ''}</span>
            <span class="ag-num">${won(r.avg)}</span>
            <span class="ag-num">${r.count}건</span>
          </div>`).join('')}
      </div>

      <p class="ag-note">앞선 체결 기록 일부는 시연용 목업이에요. 방금 확정한 거래는 그 슬롯 맨 앞에 더해져요.</p>

      <div class="ag-btn-row">
        <button type="button" class="ag-btn" data-nav="s05">대타 하기</button>
        <button type="button" class="ag-btn primary" data-nav="s04">대타 구하기</button>
      </div>
    </div>
  `;

  root.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => nav(btn.dataset.nav));
  });
}
