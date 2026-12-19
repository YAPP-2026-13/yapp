import { store, STANDBY_STEPS } from '../store.js';
import { won, nav, toast } from '../ui.js';
import { ai } from '../ai.js';

export const title = '대기 시간 등록';

const MIN_WAGE = 10320;
const CSS_HREF = './css/antigravity.css';

const REGIONS = ['강남·역삼', '홍대·연남', '성수·건대', '잠실·송파', '명동·을지로', '여의도'];
const CATEGORIES = ['카페', '음식점', '판매', '행사', '편의점', '주방보조'];
const ARRIVE_OPTIONS = [15, 30, 60];
const RADIUS_OPTIONS = [1, 3, 5, 10];
const MAX_HOURS_OPTIONS = [2, 4, 6, 8];
const CALL_PRESETS = [
  '근무 시작 30분 전 호출 / 최소 2시간 보장',
  '즉시 호출 가능 / 최소 3시간 보장',
  '피크 타임(17~22시) 한정 호출',
];
const RESTRICTION_PRESETS = [
  '자유 이동 가능(도착 시간 내 복귀)',
  '반경 3km 이내 대기',
  '음주·수면 불가 / 연락 즉시 응답',
];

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

function fmtRange(start, end) {
  const s = String(start || '').replace('2026-12-25T', '12/25 ').replace('T', ' ');
  const e = String(end || '').replace('2026-12-25T', '').replace('T', ' ');
  return `${s || '12/25 12:00'} ~ ${e || '20:00'}`;
}

// 목업은 영어 키(available 등), 화면은 PRD 7절 한글 이름을 쓴다
const sbLabel = (st) => STANDBY_STEPS.find((x) => x.key === st)?.label || st || '대기 가능';

function statusChipClass(status) {
  if (status === '대기 계약 확정' || status === '대기 중') return 'green';
  if (status === '제안 접수') return 'amber';
  return 'blue';
}

export default function render(root) {
  ensureCss();
  const state = store.get() || {};
  const myId = state.me?.id || 'u1';
  const myStandby = (Array.isArray(state.standby) ? state.standby : []).filter(
    (s) => !s.workerId || s.workerId === myId || s.workerId === 'w1'
  );
  const allStandby = Array.isArray(state.standby) ? state.standby : [];

  // Draft kept in closure across internal re-renders
  const draft = {
    start: '2026-12-25T12:00',
    end: '2026-12-25T20:00',
    region: '성수·건대',
    radiusKm: 3,
    arriveMin: 30,
    categories: ['카페', '판매'],
    standbyPay: 25000,
    hourly: 13000,
    maxHours: 4,
    callRule: CALL_PRESETS[0],
    restriction: RESTRICTION_PRESETS[0],
  };

  function calcMinPayout() {
    const sb = Math.max(0, Number(draft.standbyPay) || 0);
    const hr = Math.max(0, Number(draft.hourly) || 0);
    const mh = Math.max(1, Number(draft.maxHours) || 2);
    return { sb, hr, mh, fullCall: sb + hr * mh };
  }

  function validateHourly(val) {
    const num = Number(val);
    if (!Number.isFinite(num) || num < MIN_WAGE) {
      return `2026년 최저시급(${won(MIN_WAGE)}) 미만은 등록할 수 없어요.`;
    }
    return '';
  }

  function updateSummary() {
    const { sb, hr, mh, fullCall } = calcMinPayout();
    const err = validateHourly(hr);
    const summaryEl = root.querySelector('[data-role="summary"]');
    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="ag-kpi-grid">
          <div class="ag-kpi">
            <span class="ag-kpi-label">미호출 시 확정 수익</span>
            <span class="ag-kpi-val green ag-num">${won(sb)}</span>
            <span class="ag-kpi-sub">약정 대기 보상 100%</span>
          </div>
          <div class="ag-kpi">
            <span class="ag-kpi-label">최대 호출 시 예상</span>
            <span class="ag-kpi-val red ag-num">${won(fullCall)}</span>
            <span class="ag-kpi-sub">대기 + ${mh}시간 × ${won(hr)}</span>
          </div>
        </div>
      `;
    }
    const hourlyInput = root.querySelector('#ag-sb-hourly');
    const hourlyMsg = root.querySelector('[data-role="hourly-msg"]');
    const submitBtn = root.querySelector('[data-role="submit-btn"]');
    if (hourlyInput && hourlyMsg) {
      if (err) {
        hourlyInput.classList.add('invalid');
        hourlyInput.classList.remove('valid');
        hourlyMsg.innerHTML = `<span class="ag-error">⚠ ${esc(err)}</span>`;
      } else {
        hourlyInput.classList.remove('invalid');
        hourlyInput.classList.add('valid');
        const diff = hr - MIN_WAGE;
        hourlyMsg.innerHTML = `<span class="ag-ok">✓ 최저시급 충족 (${diff > 0 ? `+${won(diff)}` : '최저 기준'})</span>`;
      }
    }
    if (submitBtn) submitBtn.disabled = Boolean(err);
  }

  root.innerHTML = `
    <div class="ag-wrap">
      <div class="ag-page-head">
        <div>
          <span class="ag-eyebrow">P1 · 긴급 대비 인력</span>
          <h2 class="ag-page-title">대기 시간 등록</h2>
          <p class="ag-page-desc">크리스마스 대기 가능 시간을 등록하면 사업주들의 대기 계약 제안을 받아 비교할 수 있어요.</p>
        </div>
        <span class="ag-ticker up">평균 대기 2.8만</span>
      </div>

      <div class="ag-card highlight-green" data-role="summary"></div>

      <form class="ag-card" id="ag-sb-form" novalidate>
        <div class="ag-card-head">
          <h3 class="ag-card-title">대기 시간 · 지역</h3>
          <span class="ag-chip sm">2026-12-25</span>
        </div>

        <div class="ag-row-2 ag-row-dt">
          <div class="ag-field">
            <label class="ag-label" for="ag-sb-start">대기 시작<span class="req">*</span></label>
            <input class="ag-input ag-num" id="ag-sb-start" type="datetime-local" value="${esc(draft.start)}" required />
          </div>
          <div class="ag-field">
            <label class="ag-label" for="ag-sb-end">대기 종료<span class="req">*</span></label>
            <input class="ag-input ag-num" id="ag-sb-end" type="datetime-local" value="${esc(draft.end)}" required />
          </div>
        </div>

        <div class="ag-field">
          <label class="ag-label" for="ag-sb-region">활동 지역<span class="req">*</span></label>
          <select class="ag-select" id="ag-sb-region">
            ${REGIONS.map((r) => `<option value="${esc(r)}" ${r === draft.region ? 'selected' : ''}>${esc(r)}</option>`).join('')}
          </select>
        </div>

        <div class="ag-field">
          <span class="ag-label">이동 가능 범위</span>
          <div class="ag-chip-row" data-group="radiusKm">
            ${RADIUS_OPTIONS.map((km) => `<button type="button" class="ag-chip btn ${km === draft.radiusKm ? 'active' : ''}" data-val="${km}">${km}km 이내</button>`).join('')}
          </div>
        </div>

        <div class="ag-field">
          <span class="ag-label">호출 후 도착 가능 시간<span class="req">*</span></span>
          <div class="ag-seg" data-group="arriveMin">
            ${ARRIVE_OPTIONS.map((m) => `<button type="button" class="ag-seg-btn ${m === draft.arriveMin ? 'active' : ''}" data-val="${m}">${m === 60 ? '1시간' : `${m}분`} 이내</button>`).join('')}
          </div>
        </div>

        <div class="ag-field">
          <span class="ag-label">업무 유형 (복수 선택)<span class="req">*</span></span>
          <div class="ag-chip-row" data-group="categories">
            ${CATEGORIES.map((c) => `<button type="button" class="ag-chip btn ${draft.categories.includes(c) ? 'active' : ''}" data-val="${esc(c)}">${esc(c)}</button>`).join('')}
          </div>
        </div>

        <hr class="ag-divider" />

        <div class="ag-card-head">
          <h3 class="ag-card-title">희망 보상 · 근무 한도</h3>
          <span class="ag-chip sm amber">최저 ${won(MIN_WAGE)}</span>
        </div>

        <button type="button" class="ag-ai-btn" data-role="ai-standby-btn">✨ AI 대기 보상 추천</button>
        <div data-role="ai-standby-box" hidden></div>

        <div class="ag-field">
          <label class="ag-label" for="ag-sb-pay">
            <span>희망 대기 보상 (미호출 시에도 지급)<span class="req">*</span></span>
          </label>
          <input class="ag-input ag-num" id="ag-sb-pay" type="number" min="0" step="1000" value="${draft.standbyPay}" required />
          <div class="ag-chip-row" data-group="payPreset">
            ${[15000, 25000, 35000, 50000].map((p) => `<button type="button" class="ag-chip btn sm" data-val="${p}">${won(p)}</button>`).join('')}
          </div>
        </div>

        <div class="ag-field">
          <label class="ag-label" for="ag-sb-hourly">
            <span>희망 근무 시급 (호출 시 추가)<span class="req">*</span></span>
          </label>
          <input class="ag-input ag-num" id="ag-sb-hourly" type="number" step="100" value="${draft.hourly}" required />
          <div data-role="hourly-msg"></div>
          <div class="ag-chip-row" data-group="hourlyPreset">
            ${[10320, 12000, 14000, 16000].map((p) => `<button type="button" class="ag-chip btn sm" data-val="${p}">${won(p)}</button>`).join('')}
          </div>
        </div>

        <div class="ag-field">
          <span class="ag-label">최대 근무 가능 시간<span class="req">*</span></span>
          <div class="ag-seg" data-group="maxHours">
            ${MAX_HOURS_OPTIONS.map((h) => `<button type="button" class="ag-seg-btn ${h === draft.maxHours ? 'active-green' : ''}" data-val="${h}">${h}시간</button>`).join('')}
          </div>
        </div>

        <hr class="ag-divider" />

        <div class="ag-field">
          <label class="ag-label" for="ag-sb-call">호출 조건</label>
          <input class="ag-input" id="ag-sb-call" type="text" value="${esc(draft.callRule)}" placeholder="예: 근무 시작 30분 전 호출 / 최소 2시간 보장" />
          <div class="ag-chip-row" data-group="callPreset">
            ${CALL_PRESETS.map((p, i) => `<button type="button" class="ag-chip btn sm" data-idx="${i}">${esc(p.split('/')[0].trim())}</button>`).join('')}
          </div>
        </div>

        <div class="ag-field">
          <label class="ag-label" for="ag-sb-restrict">대기 중 활동 제한</label>
          <input class="ag-input" id="ag-sb-restrict" type="text" value="${esc(draft.restriction)}" placeholder="예: 반경 3km 이내 대기, 자유 이동 등" />
          <div class="ag-chip-row" data-group="restrictPreset">
            ${RESTRICTION_PRESETS.map((p, i) => `<button type="button" class="ag-chip btn sm" data-idx="${i}">${esc(p.split('/')[0].trim())}</button>`).join('')}
          </div>
        </div>

        <div class="ag-banner">
          <span>ℹ️</span>
          <div>사전 대기 계약 확정 시 호출 여부와 관계없이 약정 대기 보상이 지급됩니다. 중복 근무·대기 계약은 제한됩니다.</div>
        </div>

        <button type="submit" class="ag-btn primary block" data-role="submit-btn">대기 가능 시간 등록하기</button>
      </form>

      <div class="ag-section-label">
        <span>등록된 대기 현황 (${allStandby.length}건)</span>
        <button type="button" class="ag-chip btn sm" data-nav="s18">받은 제안 보기 →</button>
      </div>

      <div class="ag-card subtle">
        ${
          allStandby.length === 0
            ? `<div class="ag-empty">아직 등록된 대기 시간이 없어요.<br/>위 폼에서 첫 대기 시간을 등록해 보세요.</div>`
            : allStandby
                .slice()
                .reverse()
                .map((sb) => {
                  const isMine = !sb.workerId || sb.workerId === myId || sb.workerId === 'w1';
                  const st = sbLabel(sb.status);
                  return `
                    <div class="ag-list-item" style="align-items:flex-start;">
                      <div class="ag-list-body">
                        <div class="ag-list-title">${esc(sb.region || '서울')} · ${fmtRange(sb.start, sb.end)}</div>
                        <div class="ag-list-sub">
                          도착 ${sb.arriveMin || 30}분 · 최대 ${sb.maxHours || 4}시간
                          ${Array.isArray(sb.categories) && sb.categories.length ? ` · ${esc(sb.categories.join(', '))}` : ''}
                        </div>
                        <div class="ag-chip-row" style="margin-top:6px;">
                          <span class="ag-chip sm ${statusChipClass(st)}">${esc(st)}</span>
                          <span class="ag-ticker up">대기 ${won(sb.standbyPay || 0)}</span>
                          <span class="ag-ticker">시급 ${won(sb.hourly || MIN_WAGE)}</span>
                          ${isMine ? '<span class="ag-chip sm">내 등록</span>' : ''}
                        </div>
                      </div>
                      <button type="button" class="ag-btn sm ghost" data-go-s17="${esc(sb.id)}">제안</button>
                    </div>
                  `;
                })
                .join('')
        }
        ${
          myStandby.length > 0
            ? `<div class="ag-btn-row" style="margin-top:4px;">
                 <button type="button" class="ag-btn sm ghost" data-nav="s17">사업주 제안 보기 (S17)</button>
                 <button type="button" class="ag-btn sm green" data-nav="s18">받은 제안 비교 (S18)</button>
               </div>`
            : ''
        }
      </div>

      <p class="ag-note">대기 보상 및 대기 중 활동 제한의 근로시간 인정 여부는 MVP 시뮬레이션 기준이며 실제 법률 검토가 필요합니다.</p>
    </div>
  `;

  updateSummary();

  // Bind text/number/date inputs
  const bindVal = (sel, key, isNum = false) => {
    const el = root.querySelector(sel);
    if (!el) return;
    el.addEventListener('input', () => {
      draft[key] = isNum ? Number(el.value) : el.value;
      updateSummary();
    });
    el.addEventListener('change', () => {
      draft[key] = isNum ? Number(el.value) : el.value;
      updateSummary();
    });
  };
  bindVal('#ag-sb-start', 'start');
  bindVal('#ag-sb-end', 'end');
  bindVal('#ag-sb-region', 'region');
  bindVal('#ag-sb-pay', 'standbyPay', true);
  bindVal('#ag-sb-hourly', 'hourly', true);
  bindVal('#ag-sb-call', 'callRule');
  bindVal('#ag-sb-restrict', 'restriction');

  // Single-select chip/seg groups
  const bindSingle = (group, key, activeClass = 'active', isNum = true) => {
    const wrap = root.querySelector(`[data-group="${group}"]`);
    if (!wrap) return;
    wrap.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-val]');
      if (!btn) return;
      draft[key] = isNum ? Number(btn.dataset.val) : btn.dataset.val;
      wrap.querySelectorAll('button').forEach((b) => b.classList.remove(activeClass));
      btn.classList.add(activeClass);
      updateSummary();
    });
  };
  bindSingle('radiusKm', 'radiusKm', 'active', true);
  bindSingle('arriveMin', 'arriveMin', 'active', true);
  bindSingle('maxHours', 'maxHours', 'active-green', true);

  // Multi-select categories
  const catWrap = root.querySelector('[data-group="categories"]');
  if (catWrap) {
    catWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-val]');
      if (!btn) return;
      const val = btn.dataset.val;
      if (draft.categories.includes(val)) {
        if (draft.categories.length === 1) {
          toast('업무 유형은 최소 1개 선택해야 해요.');
          return;
        }
        draft.categories = draft.categories.filter((c) => c !== val);
        btn.classList.remove('active');
      } else {
        draft.categories.push(val);
        btn.classList.add('active');
      }
    });
  }

  // Presets
  root.querySelector('[data-group="payPreset"]')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-val]');
    if (!btn) return;
    draft.standbyPay = Number(btn.dataset.val);
    const input = root.querySelector('#ag-sb-pay');
    if (input) input.value = String(draft.standbyPay);
    updateSummary();
  });

  root.querySelector('[data-group="hourlyPreset"]')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-val]');
    if (!btn) return;
    draft.hourly = Number(btn.dataset.val);
    const input = root.querySelector('#ag-sb-hourly');
    if (input) input.value = String(draft.hourly);
    updateSummary();
  });

  root.querySelector('[data-group="callPreset"]')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-idx]');
    if (!btn) return;
    draft.callRule = CALL_PRESETS[Number(btn.dataset.idx)];
    const input = root.querySelector('#ag-sb-call');
    if (input) input.value = draft.callRule;
  });

  root.querySelector('[data-group="restrictPreset"]')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-idx]');
    if (!btn) return;
    draft.restriction = RESTRICTION_PRESETS[Number(btn.dataset.idx)];
    const input = root.querySelector('#ag-sb-restrict');
    if (input) input.value = draft.restriction;
  });

  // Form submit
  root.querySelector('#ag-sb-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const err = validateHourly(draft.hourly);
    if (err) {
      toast(err);
      root.querySelector('#ag-sb-hourly')?.focus();
      return;
    }
    if (!draft.start || !draft.end) {
      toast('대기 시작·종료 시간을 입력해 주세요.');
      return;
    }
    if (new Date(draft.end) <= new Date(draft.start)) {
      toast('대기 종료 시간은 시작 시간보다 늦어야 해요.');
      return;
    }
    if (draft.standbyPay < 0) {
      toast('희망 대기 보상은 0원 이상이어야 해요.');
      return;
    }

    const newId = `sb_${Date.now().toString(36)}`;
    store.set((s) => {
      if (!Array.isArray(s.standby)) s.standby = [];
      if (!Array.isArray(s.notifications)) s.notifications = [];
      s.standby.push({
        id: newId,
        workerId: s.me?.id || 'u1',
        workerName: s.me?.name || '김솔로',
        start: draft.start,
        end: draft.end,
        region: draft.region,
        radiusKm: draft.radiusKm,
        arriveMin: draft.arriveMin,
        categories: [...draft.categories],
        standbyPay: Math.round(Number(draft.standbyPay) || 0),
        hourly: Math.round(Number(draft.hourly) || MIN_WAGE),
        maxHours: draft.maxHours,
        callRule: draft.callRule.trim() || CALL_PRESETS[0],
        restriction: draft.restriction.trim() || RESTRICTION_PRESETS[0],
        status: '대기 가능',
        createdAt: new Date().toISOString(),
      });
      s.notifications.unshift({
        id: `n_${Date.now().toString(36)}`,
        to: 'owner',
        text: `${s.me?.name || '김솔로'}님이 ${draft.region} 대기 가능 시간을 등록했어요.`,
        at: new Date().toISOString(),
        read: false,
      });
    });
    toast('대기 시간이 등록됐어요. 사업주 제안을 기다려 보세요!');
  });

  // AI standby compensation recommendation
  const aiBtn = root.querySelector('[data-role="ai-standby-btn"]');
  const aiBox = root.querySelector('[data-role="ai-standby-box"]');
  aiBtn?.addEventListener('click', async () => {
    aiBtn.disabled = true;
    const prev = aiBtn.textContent;
    aiBtn.textContent = '✨ AI가 시세 분석 중…';
    try {
      const rec = await ai.suggestStandby({ ...draft });
      if (!root.isConnected || !aiBox) return;
      aiBox.hidden = false;
      aiBox.innerHTML = `
        <div class="ag-ai-card">
          <div class="ag-ai-card-inner">
            <div class="ag-card-head">
              <span class="ag-ai-label">✨ ${esc(rec.source || 'AI 추천(시뮬레이션)')}</span>
              <button type="button" class="ag-chip btn sm active" data-apply-ai="1">추천값 적용</button>
            </div>
            <div class="ag-kv-list">
              <div class="ag-kv"><span class="k">추천 대기 보상</span><span class="v green">${won(rec.standbyPay)}</span></div>
              <div class="ag-kv"><span class="k">추천 근무 시급</span><span class="v">${won(rec.hourly)}</span></div>
            </div>
            <div class="ag-help" >${esc(rec.reason)}</div>
          </div>
        </div>
      `;
      aiBox.querySelector('[data-apply-ai]')?.addEventListener('click', () => {
        draft.standbyPay = Number(rec.standbyPay) || draft.standbyPay;
        draft.hourly = Math.max(MIN_WAGE, Number(rec.hourly) || draft.hourly);
        const payIn = root.querySelector('#ag-sb-pay');
        const hrIn = root.querySelector('#ag-sb-hourly');
        if (payIn) payIn.value = String(draft.standbyPay);
        if (hrIn) hrIn.value = String(draft.hourly);
        updateSummary();
        toast('AI 추천 대기 보상·시급을 적용했어요!');
      });
    } catch {
      toast('AI 추천을 불러오지 못했어요.');
    } finally {
      aiBtn.disabled = false;
      aiBtn.textContent = prev;
    }
  });

  // Navigation buttons
  root.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', () => nav(btn.dataset.nav));
  });
  root.querySelectorAll('[data-go-s17]').forEach((btn) => {
    btn.addEventListener('click', () => nav('s17', { standbyId: btn.dataset.goS17 }));
  });
}
