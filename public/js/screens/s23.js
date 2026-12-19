// S23 사업주 대시보드: 내 매장 요청·지원자·사전 대기·긴급 공백을 store 값으로 보여 준다 (피그마 WF 스타일)
import { store, totalOf, dealStage, workerOf, STANDBY_STEPS } from '../store.js';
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

const DONE_STAGES = ['confirmed', 'working', 'done', 'settled'];
const sbLabel = (st) => STANDBY_STEPS.find((x) => x.key === st)?.label || st || '대기 가능';
// S19와 같은 기준: 대기 계약 확정·대기 중 = 사전 대기 확보
const isContracted = (sb) => ['대기 계약 확정', '대기 중'].includes(sbLabel(sb.status));

function appPill(a) {
  if (a.selected && a.agreed) return ['확정', 'strong'];
  if (a.selected) return ['최종 선택', 'strong'];
  if (a.ownerApproved === true) return ['승인 완료', 'outline'];
  return ['승인 대기', 'neutral'];
}

export default function render(root) {
  ensureCss();
  const state = store.get() || {};
  const shopName = state.owner?.shop || '내 매장';
  const requests = Array.isArray(state.requests) ? state.requests : [];
  const apps = Array.isArray(state.applications) ? state.applications : [];
  const standbyList = Array.isArray(state.standby) ? state.standby : [];
  const emergencies = Array.isArray(state.emergencies) ? state.emergencies : [];
  const workers = (Array.isArray(state.workers) ? state.workers : []).filter((w) => w.public);

  // 내 매장 요청(취소·만료 제외)
  const myReqs = requests.filter((r) => r.shop === shopName && !['canceled', 'expired'].includes(dealStage(r, state)));
  const confirmedReqs = myReqs.filter((r) => DONE_STAGES.includes(dealStage(r, state)));

  // 사전 대기: S19와 같은 수, 대기 보상은 내 매장과 확정한 계약만
  const contracted = standbyList.filter(isContracted);
  const standbyPay = (state.standbyOffers || [])
    .filter((o) => o.ownerShop === shopName && ['대기 계약 확정', 'accepted'].includes(o.status))
    .reduce((s, o) => s + (Number(o.standbyPay) || 0), 0);

  // 예상 총 인건비: 내 요청마다 선택한 지원자의 제안 금액(없으면 요청 금액) + 확정한 대기 보상
  const laborCost = myReqs.reduce((sum, r) => {
    const sel = apps.find((a) => a.requestId === r.id && a.selected);
    return sum + totalOf(r, sel ? (sel.counterExtra ?? sel.proposedExtra) : undefined);
  }, 0) + standbyPay;

  const openEmergencies = emergencies.filter((e) => !e.status || ['open', 'calling', 'pending', '호출 요청'].includes(e.status));

  // S10(복수 승인)으로 갈 때 쓸 요청: 승인 대기 지원이 있는 내 요청 → 내 첫 요청 → 아무 요청
  const approvalReq = myReqs.find((r) => r.ownerToken && apps.some((a) => a.requestId === r.id && a.ownerApproved == null))
    || myReqs.find((r) => r.ownerToken) || requests.find((r) => r.ownerToken);
  const approvalToken = approvalReq?.ownerToken || '';
  const pendingCount = apps.filter((a) => myReqs.some((r) => r.id === a.requestId) && a.ownerApproved == null).length;

  // 투입 인력: 내 요청의 지원자(거절 제외)
  const roster = myReqs.flatMap((r) => apps
    .filter((a) => a.requestId === r.id && a.ownerApproved !== false)
    .map((a) => ({ a, r, w: workerOf(a.workerId, state) })));

  const nearby = workers.slice().sort((a, b) => (b.trust || 0) - (a.trust || 0)).slice(0, 3);

  root.innerHTML = `
    <div class="ag-wrap">
      <div class="ag-page-head">
        <div>
          <h2 class="ag-page-title">${esc(shopName)}</h2>
          <p class="ag-page-desc">12/25 크리스마스 운영 현황</p>
        </div>
      </div>

      <div class="ag-card">
        <div class="ag-help">예상 총 인건비</div>
        <div class="ag-num ag-big">${won(laborCost)}</div>
        <div class="ag-list-sub">대기 보상 ${won(standbyPay)} 포함 · 내 요청 ${myReqs.length}건 기준</div>
        <div class="ag-kpi-grid ag-kpi-3">
          <div class="ag-kpi"><span class="ag-kpi-label">근무 확정</span><span class="ag-kpi-val ag-num">${confirmedReqs.length}/${myReqs.length}건</span></div>
          <div class="ag-kpi"><span class="ag-kpi-label">사전 대기 확보</span><span class="ag-kpi-val ag-num">${contracted.length}명</span></div>
          <div class="ag-kpi"><span class="ag-kpi-label">긴급 요청</span><span class="ag-kpi-val ag-num">${openEmergencies.length}건</span></div>
        </div>
      </div>

      <div class="ag-btn-grid">
        <button type="button" class="ag-btn" data-nav="s10" data-token="${esc(approvalToken)}">복수 승인${pendingCount ? ` · ${pendingCount}명 대기` : ''}</button>
        <button type="button" class="ag-btn" data-nav="s19">긴급 호출</button>
        <button type="button" class="ag-btn" data-nav="s17">대기 제안</button>
        <button type="button" class="ag-btn" data-nav="s21">근무 인증</button>
      </div>

      <div class="ag-section-label"><span>투입 인력 · 지원자</span><span>${roster.length + contracted.length}명</span></div>
      <div class="ag-card ag-list">
        ${roster.length + contracted.length === 0 ? '<div class="ag-empty">아직 지원자가 없어요.</div>' : ''}
        ${roster.map(({ a, r, w }) => {
          const [pill, tone] = appPill(a);
          return `
          <button type="button" class="ag-list-item ag-row-btn" data-nav="s10" data-token="${esc(r.ownerToken || approvalToken)}">
            <div class="ag-avatar">${esc((w.name || '?').slice(0, 1))}</div>
            <div class="ag-list-body">
              <div class="ag-list-title">${esc(w.name)}</div>
              <div class="ag-list-sub">${esc(r.category)} 대타 · ${esc(r.start)}~${esc(r.end)} · ${won(totalOf(r, a.counterExtra ?? a.proposedExtra))}</div>
            </div>
            <span class="ag-badge ${tone}">${esc(pill)}</span>
          </button>`;
        }).join('')}
        ${contracted.map((sb) => {
          const w = workerOf(sb.workerId, state);
          return `
          <button type="button" class="ag-list-item ag-row-btn" data-nav="s17" data-standby="${esc(sb.id)}">
            <div class="ag-avatar">${esc((w.name || '?').slice(0, 1))}</div>
            <div class="ag-list-body">
              <div class="ag-list-title">${esc(w.name)}</div>
              <div class="ag-list-sub">사전 대기 계약 · 대기 보상 ${won(sb.standbyPay || 0)}</div>
            </div>
            <span class="ag-badge outline">${esc(sbLabel(sb.status))}</span>
          </button>`;
        }).join('')}
      </div>

      <div class="ag-section-label"><span>근무 가능 인력</span><span>먼저 제안하기</span></div>
      <div class="ag-card ag-list">
        ${nearby.map((w) => `
          <div class="ag-list-item">
            <div class="ag-avatar">${esc((w.name || '?').slice(0, 1))}</div>
            <button type="button" class="ag-list-body ag-row-btn" data-nav="s14" data-worker="${esc(w.id)}">
              <div class="ag-list-title">${esc(w.name)} · ★ ${esc(w.trust ?? '-')}</div>
              <div class="ag-list-sub">${esc(w.region)} · ${esc((w.categories || []).join('·'))} · 희망 시급 ${won(w.minHourly || 0)}</div>
            </button>
            <button type="button" class="ag-btn sm" data-nav="s15" data-worker="${esc(w.id)}">근무 제안</button>
          </div>`).join('')}
      </div>

      <button type="button" class="ag-btn ghost block" data-nav="s25">노동 시세판 보기</button>
    </div>
  `;

  root.querySelectorAll('[data-nav]').forEach((b) => {
    b.addEventListener('click', () => {
      const to = b.dataset.nav;
      // S10은 해당 요청의 ownerToken, S14·S15는 근무자 id, S17은 대기 id를 붙여 연다
      if (to === 's10' && b.dataset.token) return nav('s10', { token: b.dataset.token });
      if ((to === 's14' || to === 's15') && b.dataset.worker) return nav(to, { id: b.dataset.worker });
      if (to === 's17' && b.dataset.standby) return nav('s17', { standbyId: b.dataset.standby });
      return nav(to);
    });
  });
}
