import { store, STANDBY_STEPS } from '../store.js';
import { won, nav, toast } from '../ui.js';

export const title = '대기 계약 제안';

const MIN_WAGE = 10320;
const CSS_HREF = './css/antigravity.css';
const CALL_RULES = [
  '근무 시작 30분 전 호출 / 최소 2시간 보장',
  '피크 타임 결원 시 즉시 호출 / 최소 3시간 보장',
  '당일 14~22시 내 1회 호출 / 미호출 시 전액 지급',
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
  if (status === '자동 거절' || status === '거절') return 'red';
  return 'blue';
}

export default function render(root, params) {
  ensureCss();
  const state = store.get() || {};
  const workers = Array.isArray(state.workers) ? state.workers : [];
  const rawStandby = (Array.isArray(state.standby) ? state.standby : []).map((sb) => ({ ...sb, status: sbLabel(sb.status) }));
  const offers = Array.isArray(state.standbyOffers) ? state.standbyOffers : [];

  const getWorker = (sb) => {
    const found = workers.find((w) => w.id === sb.workerId);
    if (found) return found;
    if (sb.workerId === state.me?.id) {
      return { id: state.me.id, name: state.me.name || '김솔로', trust: state.me.trust ?? 0, expYears: 2, categories: sb.categories || ['카페'] };
    }
    return { id: sb.workerId || 'w?', name: sb.workerName || '대기 근무자', trust: 4.7, expYears: 1, categories: sb.categories || ['카페'] };
  };

  let activeFilter = 'all';
  const paramSbId = params?.get('standbyId') || params?.get('id');
  // S14에서 workerId로 오면 그 근무자의 대기를 고른다. 대기 등록이 없으면 다른 사람을 고르지 않는다.
  const paramWorkerId = params?.get('workerId');
  const workerSb = paramWorkerId ? rawStandby.find((s) => s.workerId === paramWorkerId) : null;
  const noStandbyWorker = paramWorkerId && !workerSb && !rawStandby.some((s) => s.id === paramSbId)
    ? (workers.find((w) => w.id === paramWorkerId) || { name: '이 근무자' })
    : null;
  let selectedId = rawStandby.find((s) => s.id === paramSbId)?.id || workerSb?.id || (paramWorkerId ? null : rawStandby[0]?.id) || null;

  const draft = {
    ownerShop: state.owner?.shop || '내 매장',
    standbyPay: 30000,
    hourly: 14000,
    callRule: CALL_RULES[0],
    restriction: '반경 3km 이내 대기 · 연락 5분 내 응답',
    message: '크리스마스 피크 타임 안전하게 함께할 분 찾습니다!',
  };

  function syncDraftFromSelected() {
    const sb = rawStandby.find((s) => s.id === selectedId);
    if (!sb) return;
    draft.standbyPay = Math.max(Number(sb.standbyPay) || 25000, 20000);
    draft.hourly = Math.max(Number(sb.hourly) || MIN_WAGE, MIN_WAGE);
    if (sb.callRule) draft.callRule = sb.callRule;
  }
  syncDraftFromSelected();

  function filteredStandby() {
    return rawStandby.filter((sb) => {
      if (activeFilter === '15') return Number(sb.arriveMin) <= 15;
      if (activeFilter === '30') return Number(sb.arriveMin) <= 30;
      if (activeFilter === 'cafe') {
        const w = getWorker(sb);
        const cats = Array.isArray(sb.categories) ? sb.categories : (w.categories || []);
        return cats.includes('카페');
      }
      if (activeFilter === 'food') {
        const w = getWorker(sb);
        const cats = Array.isArray(sb.categories) ? sb.categories : (w.categories || []);
        return cats.includes('음식점');
      }
      return true;
    });
  }

  function renderUI() {
    const list = filteredStandby();
    const selected = rawStandby.find((s) => s.id === selectedId) || (noStandbyWorker && !selectedId ? null : list[0]) || null;
    if (selected) selectedId = selected.id;
    const selectedWorker = selected ? getWorker(selected) : null;
    const isHourlyInvalid = !Number.isFinite(Number(draft.hourly)) || Number(draft.hourly) < MIN_WAGE;
    const sbDiff = selected ? Number(draft.standbyPay) - Number(selected.standbyPay || 0) : 0;
    const hrDiff = selected ? Number(draft.hourly) - Number(selected.hourly || 0) : 0;

    root.innerHTML = `
      <div class="ag-wrap">
        <div class="ag-page-head">
          <div>
            <span class="ag-eyebrow amber">P1 · 사업주 전용</span>
            <h2 class="ag-page-title">대기 계약 제안</h2>
            <p class="ag-page-desc">대기 중인 근무자에게 대기 보상·시급·호출 조건을 제안해 사전 인력을 확보하세요.</p>
          </div>
          <button type="button" class="ag-btn sm ghost" data-nav="s18">받은 제안</button>
        </div>

        <div class="ag-chip-row" data-role="filters">
          ${[
            ['all', `전체 ${rawStandby.length}`],
            ['15', '15분 이내'],
            ['30', '30분 이내'],
            ['cafe', '카페'],
            ['food', '음식점'],
          ]
            .map(([k, lbl]) => `<button type="button" class="ag-chip btn ${activeFilter === k ? 'active' : ''}" data-filter="${k}">${lbl}</button>`)
            .join('')}
        </div>

        ${noStandbyWorker ? `<div class="ag-banner"><span>ℹ️</span><div>${esc(noStandbyWorker.name)}님은 아직 대기 가능 시간을 등록하지 않았어요. 아래 대기 근무자 중에서 골라 주세요.</div></div>` : ''}

        <div class="ag-section-label">
          <span>대기 근무자 선택</span>
          <span>카드를 눌러 제안 대상 변경</span>
        </div>

        ${
          list.length === 0
            ? `<div class="ag-card subtle">
                 <div class="ag-empty">
                   조건에 맞는 대기 근무자가 없어요.
                   <div class="ag-btn-row" style="width:100%;">
                     <button type="button" class="ag-btn sm ghost" data-filter-reset="1">필터 초기화</button>
                     <button type="button" class="ag-btn sm primary" data-nav="s16">대기 등록하기 (S16)</button>
                   </div>
                 </div>
               </div>`
            : list
                .map((sb) => {
                  const w = getWorker(sb);
                  const isSel = sb.id === selectedId;
                  const st = sb.status || '대기 가능';
                  const isLocked = st === '대기 계약 확정' || st === '대기 중';
                  const cats = Array.isArray(sb.categories) && sb.categories.length ? sb.categories : (w.categories || ['일반']);
                  const offerCount = offers.filter((o) => o.standbyId === sb.id).length;
                  return `
                    <div class="ag-card selectable ${isSel ? 'selected' : ''}" data-pick="${esc(sb.id)}">
                      <div class="ag-card-head">
                        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                          <div class="ag-avatar ${isSel ? '' : 'green'}">${esc((w.name || '대').slice(0, 1))}</div>
                          <div style="min-width:0;">
                            <div class="ag-list-title">${esc(w.name || '대기 근무자')} <span class="ag-chip sm amber">★ ${w.trust ?? 4.8}</span></div>
                            <div class="ag-list-sub">${esc(sb.region || '서울')} · 도착 ${sb.arriveMin || 30}분 · 최대 ${sb.maxHours || 4}h</div>
                          </div>
                        </div>
                        <span class="ag-chip sm ${statusChipClass(st)}">${esc(st)}</span>
                      </div>
                      <div class="ag-kv-list">
                        <div class="ag-kv"><span class="k">대기 시간</span><span class="v">${fmtRange(sb.start, sb.end)}</span></div>
                        <div class="ag-kv"><span class="k">희망 대기 보상</span><span class="v green">${won(sb.standbyPay || 0)}</span></div>
                        <div class="ag-kv"><span class="k">희망 근무 시급</span><span class="v">${won(sb.hourly || MIN_WAGE)}</span></div>
                      </div>
                      <div class="ag-chip-row">
                        ${cats.map((c) => `<span class="ag-chip sm">${esc(c)}</span>`).join('')}
                        ${offerCount > 0 ? `<span class="ag-chip sm blue">제안 ${offerCount}건</span>` : ''}
                        ${isLocked ? `<span class="ag-chip sm green">계약 완료</span>` : ''}
                      </div>
                    </div>
                  `;
                })
                .join('')
        }

        ${
          selected
            ? `
          <form class="ag-card highlight-red" id="ag-offer-form" novalidate>
            <div class="ag-card-head">
              <div>
                <h3 class="ag-card-title">${esc(selectedWorker?.name || '대기 근무자')}님에게 제안하기</h3>
                <div class="ag-list-sub">희망 대기 ${won(selected.standbyPay || 0)} · 시급 ${won(selected.hourly || MIN_WAGE)}</div>
              </div>
              <span class="ag-ticker hot">역경매 제안</span>
            </div>

            ${
              selected.status === '대기 계약 확정' || selected.status === '대기 중'
                ? `<div class="ag-banner green"><span>✓</span><div>이미 다른 사업주와 대기 계약이 확정된 근무자입니다. 중복 계약은 제한됩니다.</div></div>`
                : ''
            }

            <div class="ag-field">
              <label class="ag-label" for="ag-of-shop">사업장명<span class="req">*</span></label>
              <input class="ag-input" id="ag-of-shop" type="text" value="${esc(draft.ownerShop)}" required />
            </div>

            <div class="ag-row-2">
              <div class="ag-field">
                <label class="ag-label" for="ag-of-pay">대기 보상<span class="req">*</span></label>
                <input class="ag-input ag-num" id="ag-of-pay" type="number" step="1000" min="0" value="${draft.standbyPay}" required />
                <span class="ag-help" data-role="sb-diff">${sbDiff >= 0 ? `희망 대비 +${won(sbDiff)}` : `희망 대비 ${won(sbDiff)}`}</span>
              </div>
              <div class="ag-field">
                <label class="ag-label" for="ag-of-hourly">근무 시급<span class="req">*</span></label>
                <input class="ag-input ag-num ${isHourlyInvalid ? 'invalid' : 'valid'}" id="ag-of-hourly" type="number" step="100" value="${draft.hourly}" required />
                <span class="ag-help" data-role="hr-diff">${isHourlyInvalid ? `최저 ${won(MIN_WAGE)} 이상` : (hrDiff >= 0 ? `희망 대비 +${won(hrDiff)}` : `희망 대비 ${won(hrDiff)}`)}</span>
              </div>
            </div>

            <div class="ag-chip-row" data-role="boost-chips">
              <button type="button" class="ag-chip btn sm" data-add-sb="5000">대기 +5,000</button>
              <button type="button" class="ag-chip btn sm" data-add-sb="10000">대기 +10,000</button>
              <button type="button" class="ag-chip btn sm" data-add-hr="1000">시급 +1,000</button>
            </div>

            <div class="ag-field">
              <label class="ag-label" for="ag-of-rule">호출 조건<span class="req">*</span></label>
              <input class="ag-input" id="ag-of-rule" type="text" value="${esc(draft.callRule)}" required />
              <div class="ag-chip-row" data-role="rule-presets">
                ${CALL_RULES.map((r, i) => `<button type="button" class="ag-chip btn sm" data-rule="${i}">${esc(r.split('/')[0].trim())}</button>`).join('')}
              </div>
            </div>

            <div class="ag-field">
              <label class="ag-label" for="ag-of-restrict">대기 중 활동 제한</label>
              <input class="ag-input" id="ag-of-restrict" type="text" value="${esc(draft.restriction)}" />
            </div>

            <div class="ag-field">
              <label class="ag-label" for="ag-of-msg">근무자에게 한마디</label>
              <textarea class="ag-textarea" id="ag-of-msg">${esc(draft.message)}</textarea>
            </div>

            <div class="ag-kpi-grid">
              <div class="ag-kpi">
                <span class="ag-kpi-label">미호출 시 지급액</span>
                <span class="ag-kpi-val green ag-num" data-role="kpi-sb">${won(draft.standbyPay)}</span>
              </div>
              <div class="ag-kpi">
                <span class="ag-kpi-label">4시간 호출 시 총액</span>
                <span class="ag-kpi-val red ag-num" data-role="kpi-total">${won(Number(draft.standbyPay) + Number(draft.hourly) * 4)}</span>
              </div>
            </div>

            <button type="submit" class="ag-btn primary block" data-role="send-offer" ${selected.status === '대기 계약 확정' || selected.status === '대기 중' || isHourlyInvalid ? 'disabled' : ''}>
              대기 계약 제안 보내기
            </button>
          </form>
        `
            : ''
        }

        <div class="ag-section-label">
          <span>보낸 대기 제안 (${offers.length}건)</span>
          <button type="button" class="ag-chip btn sm" data-nav="s19">긴급 요청 →</button>
        </div>

        <div class="ag-card subtle">
          ${
            offers.length === 0
              ? `<div class="ag-empty">아직 보낸 대기 제안이 없어요.</div>`
              : offers
                  .slice()
                  .reverse()
                  .map((o) => {
                    const st = o.status || '제안 접수';
                    return `
                      <div class="ag-list-item" style="align-items:flex-start;">
                        <div class="ag-list-body">
                          <div class="ag-list-title">${esc(o.ownerShop || '매장')}</div>
                          <div class="ag-list-sub">대기 ${won(o.standbyPay || 0)} · 시급 ${won(o.hourly || MIN_WAGE)}</div>
                          <div class="ag-list-sub" style="margin-top:2px;">${esc(o.callRule || '호출 조건 협의')}</div>
                        </div>
                        <span class="ag-chip sm ${statusChipClass(st)}">${esc(st)}</span>
                      </div>
                    `;
                  })
                  .join('')
          }
          <div class="ag-btn-row" style="margin-top:4px;">
            <button type="button" class="ag-btn sm green" data-nav="s18">근무자 화면에서 비교 (S18)</button>
            <button type="button" class="ag-btn sm ghost" data-nav="s19">긴급 호출 등록 (S19)</button>
          </div>
        </div>
      </div>
    `;

    // Bind filters
    root.querySelectorAll('[data-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFilter = btn.dataset.filter;
        renderUI();
      });
    });
    root.querySelector('[data-filter-reset]')?.addEventListener('click', () => {
      activeFilter = 'all';
      renderUI();
    });

    // Bind worker cards
    root.querySelectorAll('[data-pick]').forEach((card) => {
      card.addEventListener('click', () => {
        selectedId = card.dataset.pick;
        syncDraftFromSelected();
        renderUI();
      });
    });

    // Bind nav
    root.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => nav(btn.dataset.nav));
    });

    // Bind form inputs
    const updateLiveTotals = () => {
      const sb = Number(draft.standbyPay) || 0;
      const hr = Number(draft.hourly) || 0;
      const bad = !Number.isFinite(hr) || hr < MIN_WAGE;
      const kpiSb = root.querySelector('[data-role="kpi-sb"]');
      const kpiTotal = root.querySelector('[data-role="kpi-total"]');
      const sbDiffEl = root.querySelector('[data-role="sb-diff"]');
      const hrDiffEl = root.querySelector('[data-role="hr-diff"]');
      const hrInput = root.querySelector('#ag-of-hourly');
      const sendBtn = root.querySelector('[data-role="send-offer"]');
      if (kpiSb) kpiSb.textContent = won(sb);
      if (kpiTotal) kpiTotal.textContent = won(sb + hr * 4);
      if (selected && sbDiffEl) {
        const d = sb - Number(selected.standbyPay || 0);
        sbDiffEl.textContent = `희망 대비 ${d >= 0 ? `+${won(d)}` : won(d)}`;
      }
      if (selected && hrDiffEl) {
        if (bad) {
          hrDiffEl.innerHTML = `<span class="ag-error">최저 ${won(MIN_WAGE)} 이상</span>`;
        } else {
          const d = hr - Number(selected.hourly || 0);
          hrDiffEl.textContent = `희망 대비 ${d >= 0 ? `+${won(d)}` : won(d)}`;
        }
      }
      if (hrInput) {
        hrInput.classList.toggle('invalid', bad);
        hrInput.classList.toggle('valid', !bad);
      }
      if (sendBtn && selected) {
        const locked = selected.status === '대기 계약 확정' || selected.status === '대기 중';
        sendBtn.disabled = locked || bad;
      }
    };

    root.querySelector('#ag-of-shop')?.addEventListener('input', (e) => (draft.ownerShop = e.target.value));
    root.querySelector('#ag-of-pay')?.addEventListener('input', (e) => {
      draft.standbyPay = Number(e.target.value);
      updateLiveTotals();
    });
    root.querySelector('#ag-of-hourly')?.addEventListener('input', (e) => {
      draft.hourly = Number(e.target.value);
      updateLiveTotals();
    });
    root.querySelector('#ag-of-rule')?.addEventListener('input', (e) => (draft.callRule = e.target.value));
    root.querySelector('#ag-of-restrict')?.addEventListener('input', (e) => (draft.restriction = e.target.value));
    root.querySelector('#ag-of-msg')?.addEventListener('input', (e) => (draft.message = e.target.value));

    root.querySelectorAll('[data-add-sb]').forEach((b) => {
      b.addEventListener('click', () => {
        draft.standbyPay = Math.max(0, Number(draft.standbyPay || 0) + Number(b.dataset.addSb));
        const input = root.querySelector('#ag-of-pay');
        if (input) input.value = String(draft.standbyPay);
        updateLiveTotals();
      });
    });
    root.querySelectorAll('[data-add-hr]').forEach((b) => {
      b.addEventListener('click', () => {
        draft.hourly = Math.max(MIN_WAGE, Number(draft.hourly || MIN_WAGE) + Number(b.dataset.addHr));
        const input = root.querySelector('#ag-of-hourly');
        if (input) input.value = String(draft.hourly);
        updateLiveTotals();
      });
    });
    root.querySelectorAll('[data-rule]').forEach((b) => {
      b.addEventListener('click', () => {
        draft.callRule = CALL_RULES[Number(b.dataset.rule)];
        const input = root.querySelector('#ag-of-rule');
        if (input) input.value = draft.callRule;
      });
    });

    root.querySelector('#ag-offer-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!selected) return;
      if (Number(draft.hourly) < MIN_WAGE) {
        toast(`2026년 최저시급(${won(MIN_WAGE)}) 미만으로 제안할 수 없어요.`);
        return;
      }
      if (!draft.ownerShop.trim()) {
        toast('사업장명을 입력해 주세요.');
        return;
      }
      const offerId = `so_${Date.now().toString(36)}`;
      store.set((s) => {
        if (!Array.isArray(s.standbyOffers)) s.standbyOffers = [];
        if (!Array.isArray(s.notifications)) s.notifications = [];
        s.standbyOffers.push({
          id: offerId,
          standbyId: selected.id,
          ownerShop: draft.ownerShop.trim(),
          standbyPay: Math.round(Number(draft.standbyPay) || 0),
          hourly: Math.round(Number(draft.hourly) || MIN_WAGE),
          callRule: draft.callRule.trim() || CALL_RULES[0],
          restriction: draft.restriction.trim(),
          message: draft.message.trim(),
          status: '제안 접수',
          createdAt: new Date().toISOString(),
        });
        const target = (s.standby || []).find((x) => x.id === selected.id);
        if (target && sbLabel(target.status) === '대기 가능') {
          target.status = '제안 접수';
        }
        s.notifications.unshift({
          id: `n_${Date.now().toString(36)}`,
          to: 'worker',
          text: `${draft.ownerShop.trim()}에서 대기 계약 제안이 도착했어요. (${won(draft.standbyPay)})`,
          at: new Date().toISOString(),
          read: false,
        });
      });
      toast('대기 계약 제안을 보냈어요!');
    });
  }

  renderUI();
}
