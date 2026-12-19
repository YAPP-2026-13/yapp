import { store } from '../store.js';
import { won, nav } from '../ui.js';

export const title = '사업주 대시보드';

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
  const standbyList = Array.isArray(state.standby) ? state.standby : [];
  const emergencies = Array.isArray(state.emergencies) ? state.emergencies : [];
  const requests = Array.isArray(state.requests) ? state.requests : [];
  const workers = Array.isArray(state.workers) ? state.workers : [];

  const contractedCount = standbyList.filter(
    (s) => s.status === '대기 계약 확정' || s.status === '대기 중'
  ).length;
  const openEmergencies = emergencies.filter((e) => !['거절', '만료', '근무 완료'].includes(e.status)).length;

  const coverageSlots = [
    ['10시', 'ok', '3/3'],
    ['12시', 'ok', '4/4'],
    ['14시', 'ok', '4/4'],
    ['16시', 'standby', '3/4'],
    ['18시', 'short', '2/4'],
    ['20시', 'standby', '3/4'],
  ];

  const roster = [
    { name: workers[0]?.name || '박지민', role: '바리스타 대타', shift: '18:00~22:00', status: '확정', cls: 'green' },
    { name: workers[1]?.name || '이서윤', role: '사전 대기 계약', shift: '12:00~20:00', status: '대기 중', cls: 'amber' },
    { name: workers[2]?.name || '최민수', role: '피크 홀서빙', shift: '18:00~22:00', status: '승인 대기', cls: 'blue' },
  ];

  root.innerHTML = `
    <div class="ag-wrap">
      <div class="ag-page-head">
        <div>
          <span class="ag-eyebrow amber">P2 · 사업주 대시보드 (목업)</span>
          <h2 class="ag-page-title">루돌프 커피 성수점</h2>
          <p class="ag-page-desc">2026-12-25 크리스마스 근무 인력 및 긴급 대비 현황</p>
        </div>
        <span class="ag-ticker ${openEmergencies > 0 ? 'hot' : 'up'}">${openEmergencies > 0 ? `긴급 ${openEmergencies}` : '정상'}</span>
      </div>

      <div class="ag-kpi-grid">
        <div class="ag-kpi">
          <span class="ag-kpi-label">필요 / 확정 인력</span>
          <span class="ag-kpi-val ag-num">6 <span style="font-size:13px;color:#6f7684;">/ 8명</span></span>
          <span class="ag-kpi-sub" style="color:#ff8e92;">18~20시 2명 부족</span>
        </div>
        <div class="ag-kpi">
          <span class="ag-kpi-label">사전 대기 계약</span>
          <span class="ag-kpi-val green ag-num">${Math.max(1, contractedCount)}명</span>
          <span class="ag-kpi-sub">즉시 호출 가능 상태</span>
        </div>
        <div class="ag-kpi">
          <span class="ag-kpi-label">승인 대기 요청</span>
          <span class="ag-kpi-val amber ag-num">${Math.max(1, requests.length)}건</span>
          <span class="ag-kpi-sub">평균 승인 11분</span>
        </div>
        <div class="ag-kpi">
          <span class="ag-kpi-label">예상 인건비 합계</span>
          <span class="ag-kpi-val ag-num" style="font-size:16px;">${won(642000)}</span>
          <span class="ag-kpi-sub">대기 보상 75,000원 포함</span>
        </div>
      </div>

      <div class="ag-card">
        <div class="ag-card-head">
          <h3 class="ag-card-title">시간대별 인력 커버리지</h3>
          <span class="ag-help">12/25 당일</span>
        </div>
        <div class="ag-slot-grid">
          ${coverageSlots
            .map(
              ([t, cls, ratio]) => `
            <div class="ag-slot-cell ${cls}">
              ${t}
              <small>${ratio}</small>
            </div>
          `
            )
            .join('')}
        </div>
        <div class="ag-legend">
          <span class="ag-legend-item"><span class="ag-legend-dot" style="background:#30a46c;"></span>충원 완료</span>
          <span class="ag-legend-item"><span class="ag-legend-dot" style="background:#f5a524;"></span>대기 보강</span>
          <span class="ag-legend-item"><span class="ag-legend-dot" style="background:#e5484d;"></span>부족(긴급)</span>
        </div>
      </div>

      <div class="ag-quick-grid">
        <button type="button" class="ag-quick-tile" data-nav="s19" style="border-color:rgba(229,72,77,0.4);">
          <strong>🚨 긴급 인력 호출</strong>
          <span>사전 계약 인력 우선 호출 (S19)</span>
        </button>
        <button type="button" class="ag-quick-tile" data-nav="s17">
          <strong>🤝 대기 계약 제안</strong>
          <span>대기 근무자 ${standbyList.length}명 탐색 (S17)</span>
        </button>
        <button type="button" class="ag-quick-tile" data-nav="s10">
          <strong>✅ 대타 복수 승인</strong>
          <span>승인 링크 요청 확인 (S10)</span>
        </button>
        <button type="button" class="ag-quick-tile" data-nav="s21">
          <strong>📍 출퇴근 완료 확인</strong>
          <span>실시간 근무 인증 보기 (S21)</span>
        </button>
      </div>

      <div class="ag-card">
        <div class="ag-card-head">
          <h3 class="ag-card-title">투입 인력 명단 (목업)</h3>
          <span class="ag-chip sm">${roster.length}명</span>
        </div>
        ${roster
          .map(
            (r) => `
          <div class="ag-list-item">
            <div class="ag-avatar ${r.cls === 'green' ? 'green' : ''}" style="width:36px;height:36px;font-size:13px;">${esc(r.name.slice(0, 1))}</div>
            <div class="ag-list-body">
              <div class="ag-list-title">${esc(r.name)} · ${esc(r.role)}</div>
              <div class="ag-list-sub">${esc(r.shift)}</div>
            </div>
            <span class="ag-chip sm ${r.cls}">${esc(r.status)}</span>
          </div>
        `
          )
          .join('')}
      </div>

      <p class="ag-note">P2 목업 화면입니다. 실제 매장 POS/스케줄러 연동 없이 시연용 데이터를 표시합니다.</p>
    </div>
  `;

  root.querySelectorAll('[data-nav]').forEach((b) => {
    b.addEventListener('click', () => nav(b.dataset.nav));
  });
}
