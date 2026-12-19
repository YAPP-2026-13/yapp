import { store, myEarnings } from '../store.js';
import { won, nav } from '../ui.js';

export const title = '정산 내역';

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

export default function render(root) {
  ensureCss();
  const state = store.get() || {};
  // S01 홈과 같은 계산(store.myEarnings)으로 목록을 만든다: 누적 수익이 S01·S24·S25와 같다
  const ledger = myEarnings(state).items.map((it) => (it.kind === 'offer'
    ? { id: it.id, date: it.date, shop: it.shop, kind: '제안 수락', basePay: it.total, bonus: 0, bonusLabel: '', status: '예치·대기' }
    : { id: it.id, date: it.date, shop: it.shop, kind: '대타 근무', basePay: it.base, bonus: it.extra, bonusLabel: '대타 추가 보상', status: it.stage === 'settled' ? '지급 완료' : '예치·대기' }));

  let filter = 'all';

  function renderUI() {
    const filtered = ledger.filter((it) => {
      if (filter === 'done') return it.status === '지급 완료';
      if (filter === 'escrow') return it.status === '예치·대기';
      if (filter === 'standby') return it.status === '대기 보상';
      return true;
    });

    const sumBase = ledger.reduce((a, b) => a + b.basePay, 0);
    const sumExtra = ledger.filter((x) => x.kind === '대타 근무').reduce((a, b) => a + b.bonus, 0);
    const sumStandby = ledger.filter((x) => x.kind === '대기 보상').reduce((a, b) => a + b.bonus, 0);
    const sumUrgent = ledger.filter((x) => x.kind === '긴급 호출').reduce((a, b) => a + b.bonus, 0);
    const grandTotal = sumBase + sumExtra + sumStandby + sumUrgent;
    const paidTotal = ledger.filter((x) => x.status === '지급 완료').reduce((a, b) => a + b.basePay + b.bonus, 0);
    const escrowTotal = ledger.filter((x) => x.status !== '지급 완료').reduce((a, b) => a + b.basePay + b.bonus, 0);

    const pct = (n) => (n > 0 ? `${Math.max(4, Math.round((n / Math.max(1, grandTotal)) * 100))}%` : '0');

    root.innerHTML = `
      <div class="ag-wrap">
        <div class="ag-page-head">
          <div>
            <span class="ag-eyebrow amber">P2 · 정산 내역 (목업)</span>
            <h2 class="ag-page-title">크리스마스 수익 정산</h2>
            <p class="ag-page-desc">기본 급여·대타 추가 보상·대기 보상·긴급 추가 보상을 한눈에 확인합니다.</p>
          </div>
          <span class="ag-ticker up">수익 요약</span>
        </div>

        <div class="ag-card highlight-green">
          <div class="ag-help">크리스마스 시즌 누적 예정 수익</div>
          <div class="ag-num" style="font-size:28px;font-weight:700;letter-spacing:-0.5px;color:var(--text);">${won(grandTotal)}</div>
          <div class="ag-kpi-grid">
            <div class="ag-kpi">
              <span class="ag-kpi-label">지급 완료</span>
              <span class="ag-kpi-val green ag-num">${won(paidTotal)}</span>
            </div>
            <div class="ag-kpi">
              <span class="ag-kpi-label">예치·정산 예정</span>
              <span class="ag-kpi-val amber ag-num">${won(escrowTotal)}</span>
            </div>
          </div>

          <div style="margin-top:4px;display:flex;flex-direction:column;gap:8px;">
            <div class="ag-stacked-bar" aria-label="수익 구성 비율">
              <div class="ag-stacked-seg" style="width:${pct(sumBase)};background:#171719;"></div>
              <div class="ag-stacked-seg" style="width:${pct(sumExtra)};background:#6d7882;"></div>
              <div class="ag-stacked-seg" style="width:${pct(sumStandby)};background:#b1b8be;"></div>
              <div class="ag-stacked-seg" style="width:${pct(sumUrgent)};background:#dbdcdf;"></div>
            </div>
            <div class="ag-legend">
              <span class="ag-legend-item"><span class="ag-legend-dot" style="background:#171719;"></span>기본 ${won(sumBase)}</span>
              <span class="ag-legend-item"><span class="ag-legend-dot" style="background:#6d7882;"></span>대타 ${won(sumExtra)}</span>
              <span class="ag-legend-item"><span class="ag-legend-dot" style="background:#b1b8be;"></span>대기 ${won(sumStandby)}</span>
              <span class="ag-legend-item"><span class="ag-legend-dot" style="background:#dbdcdf;"></span>긴급 ${won(sumUrgent)}</span>
            </div>
          </div>
        </div>

        <div class="ag-seg" data-role="filter">
          ${[
            ['all', '전체'],
            ['done', '지급 완료'],
            ['escrow', '예치·대기'],
            ['standby', '대기 보상'],
          ]
            .map(([k, lbl]) => `<button type="button" class="ag-seg-btn ${filter === k ? 'active' : ''}" data-filter="${k}">${lbl}</button>`)
            .join('')}
        </div>

        <div class="ag-card">
          ${filtered.length === 0 ? '<div class="ag-help">이 분류의 정산 내역이 아직 없어요.</div>' : ''}
          ${filtered
            .map((it) => {
              const total = it.basePay + it.bonus;
              const chipCls = it.status === '지급 완료' ? 'green' : it.status === '대기 보상' ? 'blue' : 'amber';
              return `
                <div class="ag-list-item" style="align-items:flex-start;">
                  <div class="ag-list-body">
                    <div class="ag-list-title">${esc(it.shop)}</div>
                    <div class="ag-list-sub">${esc(it.date)} · ${esc(it.kind)}</div>
                    <div class="ag-list-sub" style="margin-top:3px;">
                      ${it.kind === '제안 수락' ? `제안 금액 ${won(it.basePay)}` : `${it.basePay > 0 ? `기본 ${won(it.basePay)} + ` : ''}${esc(it.bonusLabel)} ${won(it.bonus)}`}
                    </div>
                  </div>
                  <div style="text-align:right;flex-shrink:0;">
                    <div class="ag-num" style="font-size:15px;font-weight:800;">${won(total)}</div>
                    <span class="ag-chip sm ${chipCls}" style="margin-top:4px;">${esc(it.status)}</span>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="ag-banner">
          <span>ℹ️</span>
          <div><strong>예치 시뮬레이션 안내:</strong> MVP에서는 추가 보상 예치·지급 상태만 시뮬레이션하며 실제 결제는 이루어지지 않습니다.</div>
        </div>

        <div class="ag-btn-row">
          <button type="button" class="ag-btn sm ghost" data-nav="s21">근무 인증 (S21)</button>
          <button type="button" class="ag-btn sm ghost" data-nav="s24">마이페이지 (S24)</button>
        </div>
      </div>
    `;

    root.querySelectorAll('[data-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        filter = b.dataset.filter;
        renderUI();
      });
    });
    root.querySelectorAll('[data-nav]').forEach((b) => {
      b.addEventListener('click', () => nav(b.dataset.nav));
    });
  }

  renderUI();
}
