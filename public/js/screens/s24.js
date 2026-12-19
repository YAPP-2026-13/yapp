import { store, myEarnings, myTrust } from '../store.js';
import { won, nav, toast } from '../ui.js';

export const title = '마이페이지';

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
  let confirmReset = false;

  function renderUI() {
    const state = store.get() || {};
    const me = state.me || { id: 'u1', name: '김솔로' };
    const role = store.role || 'worker';
    // 지금 역할의 사람에게 온 알림만: 사업주는 owner.id·'owner', 그 밖은 내 id·'worker'
    const ownerIds = [state.owner?.id || 'owner', 'owner'];
    const myIds = [me.id, me.workerId, 'worker', 'requester'].filter(Boolean);
    const forMe = (n) => (role === 'owner' ? ownerIds : myIds).includes(n.to);
    const notifications = (Array.isArray(state.notifications) ? state.notifications : []).filter(forMe);
    const standbyCount = (state.standby || []).length;
    const offersCount = (state.standbyOffers || []).length;
    // S01 홈과 같은 값: 수익은 store.myEarnings, 신뢰도는 me.trust
    const earn = myEarnings(state);
    const trust = myTrust(state);

    const roleLabel = {
      requester: '대타 요청자',
      worker: '대타 근무자',
      owner: '사업주',
    };

    root.innerHTML = `
      <div class="ag-wrap">
        <div class="ag-page-head">
          <div>
            <span class="ag-eyebrow">P2 · 마이페이지</span>
            <h2 class="ag-page-title">내 프로필 · 신뢰도</h2>
          </div>
          <span class="ag-chip sm green">${esc(roleLabel[role] || role)}</span>
        </div>

        <div class="ag-card highlight-red">
          <div style="display:flex;align-items:center;gap:12px;">
            <div class="ag-avatar lg">${esc((me.name || '김').slice(0, 1))}</div>
            <div style="flex:1;min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong style="font-size:18px;">${esc(me.name || '김솔로')}</strong>
                <span class="ag-chip sm amber">★ ${esc(trust)}</span>
              </div>
              <div class="ag-list-sub">크리스마스 시즌 누적 수익 · <strong>${won(earn.total)}</strong></div>
              <div class="ag-chip-row" style="margin-top:6px;">
                <span class="ag-chip sm">카페 2년+</span>
                <span class="ag-chip sm">보건증 보유</span>
                <span class="ag-chip sm green">응답 매우 빠름</span>
              </div>
            </div>
          </div>

          <div class="ag-kpi-grid" style="margin-top:4px;">
            <div class="ag-kpi">
              <span class="ag-kpi-label">정상 완료 거래</span>
              <span class="ag-kpi-val green ag-num">12건</span>
            </div>
            <div class="ag-kpi">
              <span class="ag-kpi-label">지각·취소 없음</span>
              <span class="ag-kpi-val ag-num">100%</span>
            </div>
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-card-head">
            <h3 class="ag-card-title">역할 전환</h3>
            <span class="ag-help">동일 계정에서 전환</span>
          </div>
          <div class="ag-seg" data-role="roles">
            <button type="button" class="ag-seg-btn ${role === 'requester' ? 'active' : ''}" data-set-role="requester">요청자</button>
            <button type="button" class="ag-seg-btn ${role === 'worker' ? 'active-green' : ''}" data-set-role="worker">근무자</button>
            <button type="button" class="ag-seg-btn ${role === 'owner' ? 'active' : ''}" data-set-role="owner">사업주</button>
          </div>
          <button type="button" class="ag-menu-btn" style="padding:12px 0 0;border-bottom:none;font-size:15px;color:var(--muted);" data-nav="start">
            <span>역할 다시 고르기 (시작 화면)</span>
            <span class="arrow">›</span>
          </button>
        </div>

        <div class="ag-card">
          <div class="ag-card-head">
            <h3 class="ag-card-title">희망 조건 요약 (목업)</h3>
            <button type="button" class="ag-chip btn sm" data-nav="s05">수정 →</button>
          </div>
          <div class="ag-kv-list">
            <div class="ag-kv"><span class="k">활동 지역</span><span class="v">성수·건대 반경 3km</span></div>
            <div class="ag-kv"><span class="k">희망 최소 시급</span><span class="v green">${won(13000)}</span></div>
            <div class="ag-kv"><span class="k">긴급 도착 가능</span><span class="v">30분 이내</span></div>
            <div class="ag-kv"><span class="k">등록 대기 / 받은 제안</span><span class="v">${standbyCount}건 / ${offersCount}건</span></div>
          </div>
        </div>

        <div class="ag-card">
          <h3 class="ag-card-title">바로가기</h3>
          <div>
            <button type="button" class="ag-menu-btn" data-nav="s13"><span>내 거래 상태 관리 (S13)</span><span class="arrow">›</span></button>
            <button type="button" class="ag-menu-btn" data-nav="s16"><span>대기 시간 등록 (S16)</span><span class="arrow">›</span></button>
            <button type="button" class="ag-menu-btn" data-nav="s18"><span>받은 대기 제안 비교 (S18)</span><span class="arrow">›</span></button>
            <button type="button" class="ag-menu-btn" data-nav="s20"><span>긴급 호출 확인 (S20)</span><span class="arrow">›</span></button>
            <button type="button" class="ag-menu-btn" data-nav="s21"><span>출퇴근·근무 인증 (S21)</span><span class="arrow">›</span></button>
            <button type="button" class="ag-menu-btn" data-nav="s22"><span>정산 내역 확인 (S22)</span><span class="arrow">›</span></button>
            <button type="button" class="ag-menu-btn" data-nav="s23"><span>사업주 대시보드 (S23)</span><span class="arrow">›</span></button>
          </div>
        </div>

        <div class="ag-card subtle">
          <div class="ag-card-head">
            <h3 class="ag-card-title">최근 알림 (${notifications.length})</h3>
          </div>
          ${
            notifications.length === 0
              ? `<div class="ag-help">아직 도착한 알림이 없어요.</div>`
              : notifications
                  .slice(0, 4)
                  .map(
                    (n) => `
                  <div class="ag-list-item">
                    <div class="ag-list-body">
                      <div class="ag-list-title" style="white-space:normal;font-size:13px;">${esc(n.text)}</div>
                      <div class="ag-list-sub">${esc(roleLabel[role] || '')} 알림</div>
                    </div>
                  </div>
                `
                  )
                  .join('')
          }
        </div>

        ${
          confirmReset
            ? `
          <div class="ag-confirm-box danger">
            <div><strong>목업 데이터를 초기 상태로 되돌릴까요?</strong></div>
            <div class="ag-help">localStorage에 저장된 대기 등록·제안·긴급 호출 내역이 초기화됩니다.</div>
            <div class="ag-btn-row">
              <button type="button" class="ag-btn sm ghost" data-cancel-reset="1">취소</button>
              <button type="button" class="ag-btn sm primary" data-do-reset="1">초기화 실행</button>
            </div>
          </div>
        `
            : `<button type="button" class="ag-btn ghost block" data-ask-reset="1">데모 목업 데이터 초기화</button>`
        }

        <p class="ag-note">SOLO EXCHANGE · 크리스마스 노동거래소 해커톤 MVP (실제 결제·개인정보 저장 없음)</p>
      </div>
    `;

    root.querySelectorAll('[data-set-role]').forEach((b) => {
      b.addEventListener('click', () => {
        const nextRole = b.dataset.setRole;
        if (typeof store.setRole === 'function') {
          store.setRole(nextRole);
        }
        toast(`역할이 '${roleLabel[nextRole]}'로 전환됐어요.`);
        renderUI();
      });
    });

    root.querySelectorAll('[data-nav]').forEach((b) => {
      b.addEventListener('click', () => nav(b.dataset.nav));
    });

    root.querySelector('[data-ask-reset]')?.addEventListener('click', () => {
      confirmReset = true;
      renderUI();
    });
    root.querySelector('[data-cancel-reset]')?.addEventListener('click', () => {
      confirmReset = false;
      renderUI();
    });
    root.querySelector('[data-do-reset]')?.addEventListener('click', () => {
      if (typeof store.reset === 'function') store.reset();
      confirmReset = false;
      toast('목업 데이터를 초기 상태로 되돌렸어요.');
      renderUI();
    });
  }

  renderUI();
}
