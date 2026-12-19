import { store, STANDBY_STEPS } from '../store.js';
import { won, nav, toast } from '../ui.js';
import { ai } from '../ai.js';

export const title = '긴급 요청';

const MIN_WAGE = 10320;
const CSS_HREF = './css/antigravity.css';
const TASK_PRESETS = [
  '크리스마스 피크 바리스타·음료 제조',
  '홀 서빙 및 테이블 정리 보조',
  '주방 설거지·재료 준비 긴급 대체',
  '계산·선물 포장·픽업 응대',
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

function statusChipClass(status) {
  if (status === '호출 수락' || status === '이동 중' || status === '근무 중' || status === '근무 완료') return 'green';
  if (status === '거절' || status === '만료') return 'red';
  return 'amber';
}

export default function render(root) {
  ensureCss();
  const state = store.get() || {};
  const standbyList = Array.isArray(state.standby) ? state.standby : [];
  const workers = Array.isArray(state.workers) ? state.workers : [];
  const emergencies = Array.isArray(state.emergencies) ? state.emergencies : [];

  // S23과 같은 기준: 대기 계약 확정·대기 중인 대기 = 사전 확보 인력 (목업 영어 키도 한글 이름으로 바꿔 센다)
  const sbLabel = (st) => STANDBY_STEPS.find((x) => x.key === st)?.label || st || '대기 가능';
  const isContracted = (sb) => ['대기 계약 확정', '대기 중'].includes(sbLabel(sb.status));
  const preContracted = standbyList.filter(isContracted);
  const standbyAvailable = standbyList.filter((sb) => !isContracted(sb));
  // 내 매장(S23과 같은 store.owner.shop)과 그 주소(내 매장 요청의 address)
  const ownerShop = state.owner?.shop || '내 매장';
  const ownerAddress = (state.requests || []).find((r) => r.shop === ownerShop)?.address || '';

  const draft = {
    shop: ownerShop,
    location: ownerAddress,
    task: TASK_PRESETS[0],
    start: '18:00',
    end: '22:00',
    arriveMin: 30,
    respondMin: 5,
    basePay: 52000,
    urgentExtra: 35000,
    notes: '갑작스러운 결원으로 피크 타임 즉시 투입이 필요해요. 유니폼 앞치마 제공.',
  };

  function getMetrics() {
    const hours = calcHours(draft.start, draft.end);
    const minBase = Math.ceil(hours * MIN_WAGE);
    const base = Number(draft.basePay) || 0;
    const extra = Math.max(0, Number(draft.urgentExtra) || 0);
    const total = base + extra;
    const baseHourly = Math.round(base / hours);
    const effHourly = Math.round(total / hours);
    const valid = base >= minBase;
    return { hours, minBase, base, extra, total, baseHourly, effHourly, valid };
  }

  function updateSummary() {
    const m = getMetrics();
    const box = root.querySelector('[data-role="pay-summary"]');
    if (box) {
      box.innerHTML = `
        <div class="ag-kpi-grid">
          <div class="ag-kpi">
            <span class="ag-kpi-label">총 지급 보상 (${m.hours}시간)</span>
            <span class="ag-kpi-val red ag-num">${won(m.total)}</span>
            <span class="ag-kpi-sub">실효 시급 ${won(m.effHourly)}</span>
          </div>
          <div class="ag-kpi">
            <span class="ag-kpi-label">긴급 추가 보상 비중</span>
            <span class="ag-kpi-val green ag-num">+${won(m.extra)}</span>
            <span class="ag-kpi-sub">추천 시세 30,000~50,000원</span>
          </div>
        </div>
      `;
    }
    const baseInput = root.querySelector('#ag-em-base');
    const baseMsg = root.querySelector('[data-role="base-msg"]');
    const submitBtn = root.querySelector('[data-role="submit-em"]');
    if (baseInput && baseMsg) {
      if (!m.valid) {
        baseInput.classList.add('invalid');
        baseInput.classList.remove('valid');
        baseMsg.innerHTML = `<span class="ag-error">⚠ ${m.hours}시간 기준 최저 기본 급여는 ${won(m.minBase)} 이상이어야 해요.</span>`;
      } else {
        baseInput.classList.remove('invalid');
        baseInput.classList.add('valid');
        baseMsg.innerHTML = `<span class="ag-ok">✓ 기본 시급 ${won(m.baseHourly)} (최저임금 충족)</span>`;
      }
    }
    if (submitBtn) submitBtn.disabled = !m.valid;
  }

  const getWorkerName = (sb) => {
    const found = workers.find((w) => w.id === sb.workerId);
    return found?.name || sb.workerName || (sb.workerId === state.me?.id ? state.me?.name : '대기 근무자');
  };

  root.innerHTML = `
    <div class="ag-wrap">
      <div class="ag-page-head">
        <div>
          <span class="ag-eyebrow"><span class="ag-pulse-dot" style="width:7px;height:7px;"></span> P1 · 즉시 호출</span>
          <h2 class="ag-page-title">긴급 요청 등록</h2>
          <p class="ag-page-desc">갑작스러운 결근·주문 폭주 시 즉시 근무 가능한 인력을 호출합니다.</p>
        </div>
        <button type="button" class="ag-btn sm ghost" data-nav="s20">호출 화면</button>
      </div>

      <div class="ag-card highlight-red">
        <div class="ag-card-head">
          <strong style="font-size:13px;">호출 우선순위 안내</strong>
          <span class="ag-chip sm amber">자동 순차 호출</span>
        </div>
        <div class="ag-banner green" style="padding:10px 12px;">
          <span>1️⃣</span>
          <div>
            <strong>사전 계약 인력을 먼저 호출합니다</strong> (${preContracted.length}명 확보)<br/>
            응답 제한 내 미수락 또는 인원 부족 시 일반 근무 가능 인력(${standbyAvailable.length + workers.length}명)에게 자동 확대 요청합니다.
          </div>
        </div>
        <div class="ag-chip-row">
          ${
            preContracted.length > 0
              ? preContracted
                  .map((sb, i) => `<span class="ag-chip sm green">우선 #${i + 1} ${esc(getWorkerName(sb))} (${sb.arriveMin || 30}분)</span>`)
                  .join('')
              : `<span class="ag-chip sm amber">사전 계약 인력 없음 → 일반 가능 인력 즉시 호출</span>`
          }
        </div>
      </div>

      <div class="ag-card subtle" data-role="pay-summary"></div>

      <form class="ag-card" id="ag-em-form" novalidate>
        <div class="ag-card-head">
          <h3 class="ag-card-title">긴급 근무 조건</h3>
          <span class="ag-ticker hot">12/25 당일</span>
        </div>

        <div class="ag-field">
          <label class="ag-label" for="ag-em-shop">사업장명<span class="req">*</span></label>
          <input class="ag-input" id="ag-em-shop" type="text" value="${esc(draft.shop)}" required />
        </div>

        <div class="ag-field">
          <label class="ag-label" for="ag-em-loc">위치 (주소·역세권)<span class="req">*</span></label>
          <input class="ag-input" id="ag-em-loc" type="text" value="${esc(draft.location)}" required />
        </div>

        <div class="ag-field">
          <label class="ag-label" for="ag-em-task">업무 내용<span class="req">*</span></label>
          <input class="ag-input" id="ag-em-task" type="text" value="${esc(draft.task)}" required />
          <div class="ag-chip-row" data-role="task-chips">
            ${TASK_PRESETS.map((t, i) => `<button type="button" class="ag-chip btn sm" data-task="${i}">${esc(t.split(' ')[0])}·${esc(t.split(' ')[1] || '')}</button>`).join('')}
          </div>
        </div>

        <div class="ag-row-2">
          <div class="ag-field">
            <label class="ag-label" for="ag-em-start">시작 시간<span class="req">*</span></label>
            <input class="ag-input ag-num" id="ag-em-start" type="time" value="${esc(draft.start)}" required />
          </div>
          <div class="ag-field">
            <label class="ag-label" for="ag-em-end">종료 시간<span class="req">*</span></label>
            <input class="ag-input ag-num" id="ag-em-end" type="time" value="${esc(draft.end)}" required />
          </div>
        </div>

        <div class="ag-field">
          <span class="ag-label">도착 조건<span class="req">*</span></span>
          <div class="ag-seg" data-group="arriveMin">
            ${[15, 30, 60].map((m) => `<button type="button" class="ag-seg-btn ${m === draft.arriveMin ? 'active' : ''}" data-val="${m}">${m === 60 ? '1시간' : `${m}분`} 이내</button>`).join('')}
          </div>
        </div>

        <div class="ag-field">
          <span class="ag-label">응답 제한 시간<span class="req">*</span></span>
          <div class="ag-seg" data-group="respondMin">
            ${[3, 5, 10, 15].map((m) => `<button type="button" class="ag-seg-btn ${m === draft.respondMin ? 'active' : ''}" data-val="${m}">${m}분</button>`).join('')}
          </div>
        </div>

        <hr class="ag-divider" />

        <div class="ag-field">
          <label class="ag-label" for="ag-em-base">
            <span>기본 급여 (사업주 법정 임금)<span class="req">*</span></span>
            <span class="ag-chip sm amber">최저 ${won(MIN_WAGE)}/h</span>
          </label>
          <input class="ag-input ag-num" id="ag-em-base" type="number" step="1000" value="${draft.basePay}" required />
          <div data-role="base-msg"></div>
        </div>

        <div class="ag-field">
          <label class="ag-label" for="ag-em-extra">
            <span>긴급 추가 보상 (사업주 부담)<span class="req">*</span></span>
            <span class="ag-ticker up">매칭률 ↑ 추천</span>
          </label>
          <input class="ag-input ag-num" id="ag-em-extra" type="number" min="0" step="1000" value="${draft.urgentExtra}" required />
          <div class="ag-chip-row" data-role="extra-chips">
            ${[15000, 30000, 40000, 50000].map((p) => `<button type="button" class="ag-chip btn sm" data-val="${p}">+${won(p)}</button>`).join('')}
          </div>
          <button type="button" class="ag-ai-btn" data-role="ai-extra-btn" style="margin-top:4px;">✨ AI 긴급 보상 추천</button>
          <div data-role="ai-extra-box" hidden></div>
        </div>

        <div class="ag-field">
          <label class="ag-label" for="ag-em-notes">전달 사항 (선택)</label>
          <textarea class="ag-textarea" id="ag-em-notes">${esc(draft.notes)}</textarea>
        </div>

        <button type="submit" class="ag-btn primary block" data-role="submit-em">
          지금 바로 긴급 호출 발송하기
        </button>
      </form>

      <div class="ag-section-label">
        <span>발송된 긴급 요청 (${emergencies.length}건)</span>
        <span class="ag-help">눌러서 호출 화면 확인</span>
      </div>

      <div class="ag-card subtle">
        ${
          emergencies.length === 0
            ? `<div class="ag-empty">아직 발송된 긴급 요청이 없어요.</div>`
            : emergencies
                .slice()
                .reverse()
                .map((em) => {
                  const total = Number(em.basePay || 0) + Number(em.urgentExtra || 0);
                  const st = em.status || '호출 요청';
                  return `
                    <div class="ag-list-item" style="align-items:flex-start;">
                      <div class="ag-list-body">
                        <div class="ag-list-title">${esc(em.shop || '매장')} · ${esc(em.task || '긴급 지원')}</div>
                        <div class="ag-list-sub">${esc(em.start || '18:00')}~${esc(em.end || '22:00')} · 도착 ${em.arriveMin || 30}분 · 응답 ${em.respondMin || 5}분</div>
                        <div class="ag-chip-row" style="margin-top:6px;">
                          <span class="ag-chip sm ${statusChipClass(st)}">${esc(st)}</span>
                          <span class="ag-ticker hot">총 ${won(total)}</span>
                          ${em.priorityPreContract !== false ? '<span class="ag-chip sm green">사전 계약 우선</span>' : ''}
                        </div>
                      </div>
                      <button type="button" class="ag-btn sm ghost" data-open-s20="${esc(em.id)}">보기</button>
                    </div>
                  `;
                })
                .join('')
        }
      </div>
    </div>
  `;

  updateSummary();

  const bind = (sel, key, num = false) => {
    const el = root.querySelector(sel);
    if (!el) return;
    el.addEventListener('input', () => {
      draft[key] = num ? Number(el.value) : el.value;
      updateSummary();
    });
    el.addEventListener('change', () => {
      draft[key] = num ? Number(el.value) : el.value;
      updateSummary();
    });
  };
  bind('#ag-em-shop', 'shop');
  bind('#ag-em-loc', 'location');
  bind('#ag-em-task', 'task');
  bind('#ag-em-start', 'start');
  bind('#ag-em-end', 'end');
  bind('#ag-em-base', 'basePay', true);
  bind('#ag-em-extra', 'urgentExtra', true);
  bind('#ag-em-notes', 'notes');

  root.querySelectorAll('[data-task]').forEach((b) => {
    b.addEventListener('click', () => {
      draft.task = TASK_PRESETS[Number(b.dataset.task)];
      const input = root.querySelector('#ag-em-task');
      if (input) input.value = draft.task;
    });
  });

  const bindSeg = (group, key) => {
    const wrap = root.querySelector(`[data-group="${group}"]`);
    if (!wrap) return;
    wrap.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-val]');
      if (!btn) return;
      draft[key] = Number(btn.dataset.val);
      wrap.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
      btn.classList.add('active');
    });
  };
  bindSeg('arriveMin', 'arriveMin');
  bindSeg('respondMin', 'respondMin');

  root.querySelector('[data-role="extra-chips"]')?.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-val]');
    if (!btn) return;
    draft.urgentExtra = Number(btn.dataset.val);
    const input = root.querySelector('#ag-em-extra');
    if (input) input.value = String(draft.urgentExtra);
    updateSummary();
  });

  // AI urgent compensation recommendation
  const aiExtraBtn = root.querySelector('[data-role="ai-extra-btn"]');
  const aiExtraBox = root.querySelector('[data-role="ai-extra-box"]');
  aiExtraBtn?.addEventListener('click', async () => {
    aiExtraBtn.disabled = true;
    const prev = aiExtraBtn.textContent;
    aiExtraBtn.textContent = '✨ AI가 긴급 시세 계산 중…';
    try {
      const rec = await ai.suggestExtra({
        ...draft,
        date: '2026-12-25',
        urgent: true,
        priorityPreContract: true,
      });
      if (!root.isConnected || !aiExtraBox) return;
      aiExtraBox.hidden = false;
      aiExtraBox.innerHTML = `
        <div class="ag-ai-card">
          <div class="ag-ai-card-inner">
            <div class="ag-card-head">
              <span class="ag-ai-label">✨ ${esc(rec.source || 'AI 추천(시뮬레이션)')}</span>
              <button type="button" class="ag-chip btn sm active" data-apply-extra="1">추천값 적용</button>
            </div>
            <div class="ag-kv-list">
              <div class="ag-kv"><span class="k">추천 긴급 추가 보상</span><span class="v green">+${won(rec.amount)}</span></div>
              <div class="ag-kv"><span class="k">권장 범위</span><span class="v">${won(rec.low)} ~ ${won(rec.high)}</span></div>
              <div class="ag-kv"><span class="k">예상 매칭 확률</span><span class="v red">${rec.fillChance}%</span></div>
            </div>
            <div class="ag-help" >${esc(rec.reason)}</div>
          </div>
        </div>
      `;
      aiExtraBox.querySelector('[data-apply-extra]')?.addEventListener('click', () => {
        draft.urgentExtra = Number(rec.amount) || draft.urgentExtra;
        const input = root.querySelector('#ag-em-extra');
        if (input) input.value = String(draft.urgentExtra);
        updateSummary();
        toast('AI 추천 긴급 추가 보상을 적용했어요!');
      });
    } catch {
      toast('AI 추천을 불러오지 못했어요.');
    } finally {
      aiExtraBtn.disabled = false;
      aiExtraBtn.textContent = prev;
    }
  });

  root.querySelectorAll('[data-nav]').forEach((b) => {
    b.addEventListener('click', () => nav(b.dataset.nav));
  });
  root.querySelectorAll('[data-open-s20]').forEach((b) => {
    b.addEventListener('click', () => nav('s20', { id: b.dataset.openS20 }));
  });

  root.querySelector('#ag-em-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const m = getMetrics();
    if (!m.valid) {
      toast(`${m.hours}시간 기준 기본 급여는 ${won(m.minBase)} 이상이어야 해요.`);
      root.querySelector('#ag-em-base')?.focus();
      return;
    }
    if (!draft.shop.trim() || !draft.task.trim()) {
      toast('사업장명과 업무 내용을 입력해 주세요.');
      return;
    }

    const newId = `em_${Date.now().toString(36)}`;
    const now = Date.now();
    store.set((s) => {
      if (!Array.isArray(s.emergencies)) s.emergencies = [];
      if (!Array.isArray(s.notifications)) s.notifications = [];
      s.emergencies.push({
        id: newId,
        shop: draft.shop.trim(),
        location: draft.location.trim(),
        task: draft.task.trim(),
        start: draft.start,
        end: draft.end,
        arriveMin: draft.arriveMin,
        respondMin: draft.respondMin,
        basePay: Math.round(m.base),
        urgentExtra: Math.round(m.extra),
        notes: draft.notes.trim(),
        priorityPreContract: true,
        preContractCount: preContracted.length,
        status: '호출 요청',
        createdAt: now,
        expiresAt: now + draft.respondMin * 60 * 1000,
      });
      s.notifications.unshift({
        id: `n_${Date.now().toString(36)}`,
        to: 'worker',
        text: `지금 근무 가능한가요? ${draft.shop.trim()} 긴급 호출 (${won(m.total)})`,
        at: new Date().toISOString(),
        read: false,
      });
    });
    toast(
      preContracted.length > 0
        ? `사전 계약 인력 ${preContracted.length}명에게 우선 호출했어요!`
        : '가능 인력에게 긴급 호출을 발송했어요!'
    );
    nav('s20', { id: newId });
  });
}
