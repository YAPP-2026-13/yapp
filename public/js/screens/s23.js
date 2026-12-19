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

function renderGaugeSvg(value, label, subColor = 'var(--gold)') {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  const r = 42;
  const cx = 56;
  const cy = 54;
  const rad = Math.PI * (1 - v / 100);
  const dx = (cx + r * Math.cos(rad)).toFixed(1);
  const dy = (cy - r * Math.sin(rad)).toFixed(1);
  return `
    <svg viewBox="0 0 112 66" style="width:100%;max-width:128px;height:auto;display:block;" role="img" aria-label="${esc(label)} ${v}">
      <path d="M 14 54 A 42 42 0 0 1 39 15.6" fill="none" stroke="var(--red)" stroke-width="6.5" stroke-linecap="round" />
      <path d="M 44 13.7 A 42 42 0 0 1 68 13.7" fill="none" stroke="var(--gold)" stroke-width="6.5" stroke-linecap="round" />
      <path d="M 73 15.6 A 42 42 0 0 1 98 54" fill="none" stroke="var(--green)" stroke-width="6.5" stroke-linecap="round" />
      <circle cx="${dx}" cy="${dy}" r="5.2" fill="var(--text)" stroke="var(--bg)" stroke-width="2" />
      <text x="${cx}" y="44" text-anchor="middle" fill="var(--text)" font-size="20" font-weight="800" font-variant-numeric="tabular-nums">${v}</text>
      <text x="${cx}" y="58" text-anchor="middle" fill="${subColor}" font-size="9.5" font-weight="700">${esc(label)}</text>
    </svg>
  `;
}

function renderSparklineSvg(values, color = '#2ebd85') {
  const W = 132;
  const H = 46;
  const pad = 4;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(1, max - min);
  const pts = values.map((v, i) => {
    const x = pad + (i / Math.max(1, values.length - 1)) * (W - pad * 2);
    const y = pad + ((max - v) / range) * (H - pad * 2);
    return [x.toFixed(1), y.toFixed(1)];
  });
  const line = pts.map(([x, y]) => `${x},${y}`).join(' ');
  const area = `${pts[0][0]},${H} ${line} ${pts[pts.length - 1][0]},${H}`;
  return `
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:46px;display:block;" aria-hidden="true">
      <defs>
        <linearGradient id="agOwnerSpark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${color}" stop-opacity="0.34" />
          <stop offset="100%" stop-color="${color}" stop-opacity="0.0" />
        </linearGradient>
      </defs>
      <polygon points="${area}" fill="url(#agOwnerSpark)" />
      <polyline points="${line}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
    </svg>
  `;
}

export default function render(root) {
  ensureCss();
  const state = store.get() || {};
  const standbyList = Array.isArray(state.standby) ? state.standby : [];
  const emergencies = Array.isArray(state.emergencies) ? state.emergencies : [];
  const requests = Array.isArray(state.requests) ? state.requests : [];
  const workers = Array.isArray(state.workers) ? state.workers : [];

  const contractedCount = Math.max(
    1,
    standbyList.filter((s) => s.status === '대기 계약 확정' || s.status === '대기 중').length
  );
  const openEmergencies = emergencies.filter((e) => !['거절', '만료', '근무 완료'].includes(e.status)).length;
  const shopName = state.owner?.shop || '루돌프 커피 성수점';
  const fillScore = Math.min(100, Math.round((6 / 8) * 100)); // 75% filled

  const coverageSlots = [
    ['10시', 'ok', '3/3'],
    ['12시', 'ok', '4/4'],
    ['14시', 'ok', '4/4'],
    ['16시', 'standby', '3/4'],
    ['18시', 'short', '2/4'],
    ['20시', 'standby', '3/4'],
  ];

  // S10(복수 승인)으로 갈 때 쓸 요청: 내 매장 요청 중 승인 대기 지원이 있는 것 → 내 매장 첫 요청 → 아무 요청
  const apps = Array.isArray(state.applications) ? state.applications : [];
  const myReqs = requests.filter((r) => r.shop === state.owner?.shop && r.ownerToken);
  const approvalReq = myReqs.find((r) => apps.some((a) => a.requestId === r.id && a.ownerApproved == null))
    || myReqs[0] || requests.find((r) => r.ownerToken);
  // 근무자 줄은 그 사람이 지원한 내 매장 요청의 토큰을 쓴다
  const tokenFor = (w) => {
    const a = w && apps.find((x) => x.workerId === w.id && myReqs.some((r) => r.id === x.requestId));
    return (a && myReqs.find((r) => r.id === a.requestId)?.ownerToken) || approvalReq?.ownerToken || '';
  };

  const roster = [
    { name: workers[0]?.name || '박지민', role: '바리스타 대타', shift: '18:00~22:00', pay: 105000, pill: '확정', cls: 'green', token: tokenFor(workers[0]) },
    { name: workers[1]?.name || '이서윤', role: '사전 대기 계약', shift: '12:00~20:00', pay: 45000, pill: '대기 중', cls: 'gold' },
    { name: workers[2]?.name || '최민수', role: '피크 홀서빙', shift: '18:00~22:00', pay: 98000, pill: '승인 대기', cls: 'muted', token: tokenFor(workers[2]) },
    { name: '18시 긴급 공백', role: '즉시 호출 대상', shift: '18:00~22:00', pay: 112000, pill: '-2명 부족', cls: 'red' },
  ];

  root.innerHTML = `
    <div class="ag-wrap">
      <div class="ag-w-hero">
        <div style="min-width:0;">
          <div class="ag-w-hero-label">
            <span>🎄 ${esc(shopName)}</span>
            <span class="ag-chip sm ${openEmergencies > 0 ? 'red' : 'amber'}" style="padding:1px 6px;font-size:10px;">${openEmergencies > 0 ? `긴급 ${openEmergencies}` : '12/25 운영'}</span>
          </div>
          <div class="ag-w-hero-val" style="color:var(--text);">${won(642000)}</div>
          <div class="ag-w-hero-delta">
            예상 총 인건비 · <span class="gold">대기보상 ${won(75000)} 포함</span>
          </div>
        </div>
        <button type="button" class="ag-w-hero-cta" data-nav="s19">긴급 호출</button>
      </div>

      <div class="ag-w-icon-strip" aria-label="사업주 빠른 메뉴">
        <button type="button" class="ag-w-icon-item" data-nav="s19">
          <span class="ag-w-icon-circle red" style="font-size:18px;">🔔</span>
          <span>긴급 호출</span>
        </button>
        <button type="button" class="ag-w-icon-item" data-nav="s17">
          <span class="ag-w-icon-circle gold" style="font-size:18px;">🎁</span>
          <span>대기 제안</span>
        </button>
        <button type="button" class="ag-w-icon-item" data-nav="s10" data-token="${esc(approvalReq?.ownerToken || '')}">
          <span class="ag-w-icon-circle green" style="font-size:18px;">✅</span>
          <span>복수 승인</span>
        </button>
        <button type="button" class="ag-w-icon-item" data-nav="s21">
          <span class="ag-w-icon-circle" style="font-size:18px;">🎄</span>
          <span>근무 인증</span>
        </button>
        <button type="button" class="ag-w-icon-item" data-nav="s25">
          <span class="ag-w-icon-circle gold" style="font-size:18px;">⭐</span>
          <span>시세판</span>
        </button>
      </div>

      <div class="ag-w-grid-2">
        <div class="ag-w-tile">
          <div class="ag-w-tile-head">
            <span>⭐ 크리스마스 일손 지수</span>
            <span class="chev">›</span>
          </div>
          <div class="ag-w-gauge-wrap">
            ${renderGaugeSvg(fillScore, '피크 부족', 'var(--gold)')}
          </div>
          <div class="ag-w-gauge-meta">
            <span>확정 <strong style="color:#eaecef;">6/8명</strong></span>
            <span>부족 <strong style="color:#e5484d;">18시</strong></span>
          </div>
        </div>

        <div class="ag-w-tile" style="cursor:pointer;" data-nav="s17">
          <div class="ag-w-tile-head">
            <span>사전 대기 확보</span>
            <span class="chev">›</span>
          </div>
          <div>
            <div class="ag-w-tile-val">${contractedCount}명 <span style="font-size:12px;color:#707a8a;">계약</span></div>
            <div class="ag-w-tile-sub up">▲ 승인 평균 11분 (${Math.max(1, requests.length)}건)</div>
          </div>
          ${renderSparklineSvg([1, 2, 2, 3, 4, 4, 5, 6], 'var(--green)')}
        </div>
      </div>

      <section class="ag-w-list-card">
        <div class="ag-card-head">
          <strong style="font-size:13px;">시간대별 인력 커버리지</strong>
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
          <span class="ag-legend-item"><span class="ag-legend-dot" style="background:var(--green);"></span>충원 완료</span>
          <span class="ag-legend-item"><span class="ag-legend-dot" style="background:var(--gold);"></span>대기 보강</span>
          <span class="ag-legend-item"><span class="ag-legend-dot" style="background:var(--red);"></span>부족(긴급)</span>
        </div>
      </section>

      <section class="ag-w-list-card">
        <div class="ag-w-tabs">
          <span class="ag-w-tab active">투입 인력 · 공백</span>
          <button type="button" class="ag-w-tab" data-nav="s19">긴급 요청</button>
          <button type="button" class="ag-w-tab" data-nav="s17">대기 탐색</button>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:10px;color:#707a8a;padding:0 4px;">
          <span>이름 / 역할</span>
          <span>예상 보상 / 상태</span>
        </div>
        <div>
          ${roster
            .map(
              (r) => `
            <button type="button" class="ag-w-row" data-nav="${r.cls === 'red' ? 's19' : r.cls === 'gold' ? 's17' : 's10'}" data-token="${esc(r.token || '')}">
              <div style="min-width:0;">
                <div class="ag-w-row-name">${esc(r.name)}</div>
                <div class="ag-w-row-sub">${esc(r.role)} · ${esc(r.shift)}</div>
              </div>
              <div class="ag-w-row-price">
                ${won(r.pay)}
                <small>목업 기준</small>
              </div>
              <span class="ag-w-pill ${r.cls}">${esc(r.pill)}</span>
            </button>
          `
            )
            .join('')}
        </div>
      </section>

      <p class="ag-note">P2 목업 화면입니다. 실제 매장 POS/스케줄러 연동 없이 시연용 데이터를 표시합니다.</p>
    </div>
  `;

  root.querySelectorAll('[data-nav]').forEach((b) => {
    // S10은 해당 요청의 ownerToken을 붙여 연다
    b.addEventListener('click', () => nav(b.dataset.nav, b.dataset.nav === 's10' && b.dataset.token ? { token: b.dataset.token } : undefined));
  });
}
