import { store } from '../store.js';
import { won, nav, toast } from '../ui.js';

export const title = '긴급 호출';

const CSS_HREF = './css/antigravity.css';
const FLOW_STEPS = ['호출 요청', '호출 수락', '이동 중', '근무 중', '근무 완료'];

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

function calcHours(start, end) {
  const parse = (t) => {
    const m = String(t || '').match(/(\d{1,2}):(\d{2})/);
    return m ? Number(m[1]) + Number(m[2]) / 60 : null;
  };
  const s = parse(start);
  const e = parse(end);
  if (s === null || e === null) return 4;
  const diff = e > s ? e - s : 24 - s + e;
  return Math.max(0.5, Math.round(diff * 2) / 2);
}

function formatMMSS(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

// '2026-12-24T20:00' → '12/24 20:00', '18:00'은 그대로
function fmtTime(v) {
  const m = String(v || '').match(/^\d{4}-(\d{2})-(\d{2})T(\d{2}:\d{2})/);
  return m ? `${Number(m[1])}/${Number(m[2])} ${m[3]}` : String(v || '');
}

// 받침에 따라 '으로'/'로' (ㄹ 받침은 '로')
function euro(word) {
  const c = String(word || '').trim().slice(-1).charCodeAt(0) - 0xac00;
  if (c < 0 || c > 11171) return '로';
  const jong = c % 28;
  return jong === 0 || jong === 8 ? '로' : '으로';
}

function normalizeStatus(st) {
  if (!st || st === 'open' || st === 'calling' || st === 'pending') return '호출 요청';
  if (st === 'accepted') return '호출 수락';
  if (st === 'moving') return '이동 중';
  if (st === 'working') return '근무 중';
  if (st === 'done' || st === 'completed') return '근무 완료';
  if (st === 'rejected' || st === 'declined') return '거절';
  return st;
}

export default function render(root, params) {
  ensureCss();
  if (window.__agS20Timer) {
    clearInterval(window.__agS20Timer);
    window.__agS20Timer = null;
  }

  const state = store.get() || {};
  const emergencies = Array.isArray(state.emergencies) ? state.emergencies : [];
  const reqId = params?.get('id');

  // Keep per-emergency fallback expiry in memory so seed records count down smoothly
  if (!window.__agS20Expiry) window.__agS20Expiry = {};

  let active =
    emergencies.find((e) => e.id === reqId) ||
    emergencies.slice().reverse().find((e) => !['거절', '만료'].includes(normalizeStatus(e.status))) ||
    emergencies[0] ||
    null;

  if (!active) {
    root.innerHTML = `
      <div class="ag-wrap">
        <div class="ag-page-head">
          <div>
            <span class="ag-eyebrow">P1 · 긴급 호출</span>
            <h2 class="ag-page-title">지금 근무 가능한가요?</h2>
            <p class="ag-page-desc">현재 도착한 긴급 호출이 없습니다.</p>
          </div>
        </div>
        <div class="ag-card subtle">
          <div class="ag-empty">
            실시간 긴급 호출이 오면 이곳에서 카운트다운과 함께 수락할 수 있어요.
            <div class="ag-btn-row" style="width:100%;">
              <button type="button" class="ag-btn sm ghost" data-nav="s19">긴급 요청 등록 (S19)</button>
              <button type="button" class="ag-btn sm primary" data-seed-em="1">예시 호출 받아보기</button>
            </div>
          </div>
        </div>
      </div>
    `;
    root.querySelector('[data-nav]')?.addEventListener('click', () => nav('s19'));
    root.querySelector('[data-seed-em]')?.addEventListener('click', () => {
      const id = `em_demo_${Date.now().toString(36)}`;
      const now = Date.now();
      store.set((s) => {
        if (!Array.isArray(s.emergencies)) s.emergencies = [];
        s.emergencies.push({
          id,
          shop: '스노우 라떼 홍대점',
          location: '서울 마포구 어울마당로 112 (홍대입구 9번 출구)',
          task: '크리스마스 피크 바리스타 긴급 지원',
          start: '18:00',
          end: '22:00',
          arriveMin: 30,
          respondMin: 5,
          basePay: 54000,
          urgentExtra: 40000,
          priorityPreContract: true,
          status: '호출 요청',
          createdAt: now,
          expiresAt: now + 5 * 60 * 1000,
        });
      });
      toast('예시 긴급 호출이 도착했어요!');
    });
    return;
  }

  const st = normalizeStatus(active.status);
  const respondMin = Math.max(1, Number(active.respondMin) || 5);
  const totalSec = respondMin * 60;
  let expiresAt = Number(active.expiresAt);
  if (!expiresAt || Number.isNaN(expiresAt)) {
    if (!window.__agS20Expiry[active.id]) {
      window.__agS20Expiry[active.id] = Date.now() + totalSec * 1000;
    }
    expiresAt = window.__agS20Expiry[active.id];
  }

  const hours = calcHours(active.start, active.end);
  const basePay = Number(active.basePay || 0);
  const urgentExtra = Number(active.urgentExtra || 0);
  const totalPay = basePay + urgentExtra;
  const effHourly = Math.round(totalPay / hours);
  const stepIdx = FLOW_STEPS.indexOf(st);
  const isWaiting = st === '호출 요청';
  const isRejected = st === '거절';
  const isExpired = st === '만료';

  const nextActionMap = {
    '호출 수락': { label: '매장으로 이동 출발하기', next: '이동 중', desc: '출발 상태를 사업주에게 실시간 공유합니다.' },
    '이동 중': { label: '현장 도착 · 근무 시작하기', next: '근무 중', desc: '매장 도착 후 눌러 근무 중으로 전환하세요.' },
    '근무 중': { label: '근무 완료 처리하기', next: '근무 완료', desc: '종료 후 S21 근무 인증 화면에서 완료 확인을 진행합니다.' },
  };
  const nextAction = nextActionMap[st] || null;

  root.innerHTML = `
    <div class="ag-wrap">
      <div class="ag-page-head">
        <div>
          <span class="ag-eyebrow ${isWaiting ? '' : isRejected || isExpired ? 'amber' : 'green'}">
            ${isWaiting ? '<span class="ag-pulse-dot" style="width:7px;height:7px;"></span> 실시간 호출' : esc(st)}
          </span>
          <h2 class="ag-page-title">긴급 호출</h2>
        </div>
        <button type="button" class="ag-btn sm ghost" data-nav="s19">+ 요청 등록</button>
      </div>

      ${
        emergencies.length > 1
          ? `
        <div class="ag-chip-row" style="overflow-x:auto;flex-wrap:nowrap;padding-bottom:2px;">
          ${emergencies
            .slice()
            .reverse()
            .map(
              (em) => `<button type="button" class="ag-chip btn sm ${em.id === active.id ? 'active' : ''}" data-pick-em="${esc(em.id)}">${esc(em.shop || '긴급 호출')}</button>`
            )
            .join('')}
        </div>
      `
          : ''
      }

      <div class="ag-card ${isWaiting ? 'highlight-red' : isRejected || isExpired ? 'subtle' : 'highlight-green'}">
        <div class="ag-card-head">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${active.priorityPreContract !== false ? '<span class="ag-chip sm green">사전 계약 우선 호출</span>' : '<span class="ag-chip sm amber">일반 긴급 호출</span>'}
            <span class="ag-chip sm">${active.arriveMin || 30}분 내 도착</span>
          </div>
          <span class="ag-ticker ${isWaiting ? 'hot' : 'up'}">${esc(st)}</span>
        </div>

        <div>
          <div style="font-size:22px;font-weight:800;letter-spacing:-0.02em;line-height:1.25;">
            ${
              isWaiting
                ? '지금 근무 가능한가요?'
                : st === '호출 수락'
                  ? '호출을 수락했어요!'
                  : st === '이동 중'
                    ? '매장으로 이동 중입니다'
                    : st === '근무 중'
                      ? '현재 긴급 근무 중입니다'
                      : st === '근무 완료'
                        ? '긴급 근무가 완료됐어요!'
                        : isExpired
                          ? '응답 시간이 만료됐어요'
                          : '이 호출을 거절했어요'
            }
          </div>
          <p class="ag-page-desc">${esc(active.shop || '매장')} · ${esc(active.task || '긴급 인력 지원')}</p>
        </div>

        ${
          isWaiting
            ? `
          <div class="ag-countdown-box">
            <div style="display:flex;align-items:baseline;justify-content:space-between;">
              <span class="ag-help">응답 제한 카운트다운</span>
              <span class="ag-help">제한 ${respondMin}분</span>
            </div>
            <div class="ag-countdown-time" data-role="timer-text">${formatMMSS((expiresAt - Date.now()) / 1000)}</div>
            <div class="ag-bar-track">
              <div class="ag-bar-fill" data-role="timer-bar" style="width:100%"></div>
            </div>
            <span class="ag-help" data-role="timer-note">시간 내에 수락하지 않으면 다음 우선순위 인력에게 호출이 넘어갑니다.</span>
          </div>
        `
            : ''
        }

        <div class="ag-kpi-grid">
          <div class="ag-kpi">
            <span class="ag-kpi-label">총 지급 보상 (${hours}시간)</span>
            <span class="ag-kpi-val red ag-num">${won(totalPay)}</span>
            <span class="ag-kpi-sub">실효 시급 ${won(effHourly)}</span>
          </div>
          <div class="ag-kpi">
            <span class="ag-kpi-label">긴급 추가 보상</span>
            <span class="ag-kpi-val green ag-num">+${won(urgentExtra)}</span>
            <span class="ag-kpi-sub">기본 ${won(basePay)}</span>
          </div>
        </div>

        <div class="ag-kv-list">
          <div class="ag-kv"><span class="k">사업장</span><span class="v">${esc(active.shop || '매장')}</span></div>
          <div class="ag-kv"><span class="k">위치</span><span class="v" style="max-width:66%;">${esc(active.location || active.address || '-')}</span></div>
          <div class="ag-kv"><span class="k">근무 시간</span><span class="v">${esc(fmtTime(active.start) || '18:00')} ~ ${esc(fmtTime(active.end) || '22:00')} (${hours}시간)</span></div>
          <div class="ag-kv"><span class="k">도착 조건</span><span class="v red">수락 후 ${active.arriveMin || 30}분 이내</span></div>
        </div>

        ${active.notes ? `<div class="ag-card subtle" style="padding:10px 12px;font-size:13px;">${esc(active.notes)}</div>` : ''}

        ${
          isWaiting
            ? `
          <div class="ag-btn-row" data-role="decision-btns">
            <button type="button" class="ag-btn ghost" data-decline="1">거절</button>
            <button type="button" class="ag-btn green" data-accept="1">수락하기</button>
          </div>
        `
            : ''
        }
      </div>

      ${
        !isRejected && !isExpired
          ? `
        <div class="ag-card">
          <div class="ag-card-head">
            <h3 class="ag-card-title">진행 상태 (PRD 7절)</h3>
            <span class="ag-chip sm ${stepIdx >= 1 ? 'green' : 'amber'}">${esc(st)}</span>
          </div>
          <div class="ag-pipeline">
            ${FLOW_STEPS.map((label, idx) => {
              const cls = idx < stepIdx ? 'done' : idx === stepIdx ? 'current' : '';
              return `
                <div class="ag-step ${cls}">
                  <div class="ag-step-dot">${idx < stepIdx ? '✓' : idx + 1}</div>
                  <span class="ag-step-label">${esc(label)}</span>
                </div>
              `;
            }).join('')}
          </div>
          ${
            nextAction
              ? `
            <div class="ag-help">${esc(nextAction.desc)}</div>
            <button type="button" class="ag-btn primary block" data-next-status="${esc(nextAction.next)}">
              ${esc(nextAction.label)} →
            </button>
          `
              : st === '근무 완료'
                ? `
            <div class="ag-btn-row">
              <button type="button" class="ag-btn sm green" data-nav="s21">근무 인증하기 (S21)</button>
              <button type="button" class="ag-btn sm ghost" data-nav="s22">정산 내역 (S22)</button>
            </div>
          `
                : ''
          }
        </div>
      `
          : `
        <div class="ag-card subtle">
          <div class="ag-btn-row">
            <button type="button" class="ag-btn sm ghost" data-nav="s19">새 긴급 요청 (S19)</button>
            <button type="button" class="ag-btn sm primary" data-retry="1">대기 상태로 되돌리기</button>
          </div>
        </div>
      `
      }

      <p class="ag-note">근무자 수락 및 사업주 확정 이후 거래가 성립하며, 호출 후 사업주 취소 시 약정 취소 보상이 적용됩니다.</p>
    </div>
  `;

  // Start live countdown only while waiting
  if (isWaiting) {
    const timerText = root.querySelector('[data-role="timer-text"]');
    const timerBar = root.querySelector('[data-role="timer-bar"]');
    const timerNote = root.querySelector('[data-role="timer-note"]');
    const acceptBtn = root.querySelector('[data-accept]');

    const tick = () => {
      if (!root.isConnected) {
        clearInterval(window.__agS20Timer);
        window.__agS20Timer = null;
        return;
      }
      const leftSec = Math.max(0, (expiresAt - Date.now()) / 1000);
      const pct = Math.max(0, Math.min(100, (leftSec / totalSec) * 100));
      if (timerText) {
        timerText.textContent = formatMMSS(leftSec);
        timerText.style.color = leftSec <= 30 ? 'var(--orange)' : 'var(--text)';
      }
      if (timerBar) {
        timerBar.style.width = `${pct}%`;
        timerBar.classList.toggle('amber', pct <= 50 && pct > 20);
        timerBar.classList.toggle('red', pct <= 20);
      }
      if (leftSec <= 0) {
        clearInterval(window.__agS20Timer);
        window.__agS20Timer = null;
        if (timerNote) timerNote.textContent = '응답 제한 시간이 만료되었습니다. 다른 호출을 확인해 주세요.';
        if (acceptBtn) acceptBtn.disabled = true;
      }
    };
    tick();
    window.__agS20Timer = setInterval(tick, 1000);
  }

  // Bind events
  root.querySelectorAll('[data-nav]').forEach((b) => {
    b.addEventListener('click', () => nav(b.dataset.nav));
  });
  root.querySelectorAll('[data-pick-em]').forEach((b) => {
    b.addEventListener('click', () => nav('s20', { id: b.dataset.pickEm }));
  });

  const updateEmergencyStatus = (newStatus, toastMsg) => {
    if (window.__agS20Timer) {
      clearInterval(window.__agS20Timer);
      window.__agS20Timer = null;
    }
    store.set((s) => {
      const target = (s.emergencies || []).find((x) => x.id === active.id);
      if (target) {
        target.status = newStatus;
        if (newStatus === '호출 수락') target.acceptedAt = new Date().toISOString();
        if (newStatus === '호출 요청') {
          target.expiresAt = Date.now() + respondMin * 60 * 1000;
        }
      }
      if (!Array.isArray(s.notifications)) s.notifications = [];
      s.notifications.unshift({
        id: `n_${Date.now().toString(36)}`,
        to: 'owner',
        text: `${active.shop} 긴급 호출 상태가 '${newStatus}'${euro(newStatus)} 바뀌었어요.`,
        at: new Date().toISOString(),
        read: false,
      });
    });
    toast(toastMsg);
  };

  root.querySelector('[data-accept]')?.addEventListener('click', () => {
    updateEmergencyStatus('호출 수락', '긴급 호출을 수락했어요! 이동 출발 시 상태를 변경해 주세요.');
  });

  root.querySelector('[data-decline]')?.addEventListener('click', () => {
    updateEmergencyStatus('거절', '긴급 호출을 거절했어요.');
  });

  root.querySelector('[data-retry]')?.addEventListener('click', () => {
    window.__agS20Expiry[active.id] = Date.now() + respondMin * 60 * 1000;
    updateEmergencyStatus('호출 요청', '호출 대기 상태로 복구했어요.');
  });

  root.querySelectorAll('[data-next-status]').forEach((b) => {
    b.addEventListener('click', () => {
      const next = b.dataset.nextStatus;
      updateEmergencyStatus(next, `상태가 '${next}'${euro(next)} 바뀌었어요.`);
      if (next === '근무 완료') {
        setTimeout(() => nav('s21', { em: active.id }), 350);
      }
    });
  });
}
