import { store, nowIso, workHours, DEAL_STEPS, DEAL_END, server } from '../store.js';
import { won, nav, toast, loadAi } from '../ui.js';
import { setup, esc, uid, emptyState, notify, dayLabel, MIN_HOURLY } from './s05.js';

// S06 보상 제안하기 (A03) — 피그마 와이어프레임 v0.2 (노드 35:493)
export const title = '보상 제안하기';
// 상태 이름은 store.js(DEAL_STEPS·DEAL_END)를 따른다: 근무 확정(confirmed) 이후 단계와 취소·만료는 지원 마감.
const stepKeys = DEAL_STEPS.map(step => step.key);
const closedStatuses = [...stepKeys.slice(stepKeys.indexOf('confirmed')), ...Object.keys(DEAL_END)];
const plus = amount => `+${won(amount)}`;
const hasMax = req => req.maxExtra != null && req.maxExtra !== '' && Number.isFinite(Number(req.maxExtra));
const capOf = req => Math.max(Number(req.extraPay) || 0, hasMax(req) ? Number(req.maxExtra) : Number(req.basePay) || 0);

export default function render(root, params) {
  const page = setup(root);
  const state = store.get();
  const request = state.requests.find(item => item.id === params.get('id'));
  if (!request) { emptyState(page, '대타 요청을 찾을 수 없어요'); return; }
  const workerId = state.me.id;
  const previous = state.applications.find(item => item.requestId === request.id && item.workerId === workerId);
  const base = Number(request.basePay) || 0;
  const initialExtra = Number(request.extraPay) || 0;
  const initialProposal = previous?.proposedExtra ?? initialExtra;
  const deadlinePassed = request.deadline && new Date(request.deadline).getTime() <= Date.now();
  const closed = closedStatuses.includes(request.status) || deadlinePassed;
  const locked = closed || previous?.selected || previous?.agreed;
  const breakMin = Number(request.breakMin) || 0;
  const breakText = breakMin ? (breakMin % 60 ? `${breakMin}분` : `${breakMin / 60}시간`) : '없음';
  const hours = workHours(request.start, request.end, breakMin);
  // 추가 보상 상한: 요청의 maxExtra, 없으면 기본 급여. 제시된 추가 보상보다 낮게 막지는 않는다.
  const cap = capOf(request);
  const capReason = hasMax(request) ? `이 요청의 추가 보상은 최대 ${won(cap)}까지 제안할 수 있어요.` : `추가 보상은 기본 급여(${won(base)})까지만 제안할 수 있어요.`;
  const sliderMax = cap;
  const quick = [5000, 10000, 15000].map(step => initialExtra + step).filter(value => value <= cap);
  const proposing0 = request.negotiable && initialProposal !== initialExtra;

  page.innerHTML = `
    <header class="cx-head"><h1>내 시간의 가치는 내가 정해요.</h1><p class="cx-sub">기본 급여는 그대로, 크리스마스 추가 보상만 제안해요.</p></header>
    <section class="cx-box"><p class="cx-box-title">${esc(request.shop)} · ${esc(request.category)}</p><p class="cx-note cx-num">${esc(dayLabel(request.date))} ${esc(request.start)}–${esc(request.end)} · 휴게 ${breakText} · ${esc(request.region || request.address || '')}</p></section>
    <div class="cx-grid2"><div class="cx-outline"><span class="cx-outline-label">기본 급여 · 사장님 지급</span><strong class="cx-outline-value">${won(base)}</strong></div><div class="cx-outline"><span class="cx-outline-label">최초 추가 보상</span><strong class="cx-outline-value">${plus(initialExtra)}</strong></div></div>
    ${locked ? `<p class="cx-box cx-note">${closed ? '모집이 마감된 요청이에요. 새로운 대타 요청을 확인해 주세요.' : '최종 선택된 지원이에요. 내 거래에서 다음 단계를 확인해 주세요.'}</p><div class="cx-bottom"><button class="cx-btn" id="cx-locked-back">${closed ? '대타 목록 보기' : '내 거래 확인하기'}</button></div>` : `
    <form class="cx-form" id="cx-application" novalidate>
      <section class="cx-section"><h2 class="cx-label">어떻게 지원할까요?</h2><div class="cx-options">
        <label class="cx-option"><input class="cx-radio" type="radio" name="offerMode" value="accept" ${proposing0 ? '' : 'checked'}><span class="cx-option-body"><span class="cx-option-title">제시된 보상으로 지원하기</span><span class="cx-option-sub">추가 보상 ${plus(initialExtra)} · 총 ${won(base + initialExtra)}</span></span></label>
        <label class="cx-option"><input class="cx-radio" type="radio" name="offerMode" value="propose" ${proposing0 ? 'checked' : ''} ${request.negotiable ? '' : 'disabled'}><span class="cx-option-body"><span class="cx-option-title">보상 제안하기</span><span class="cx-option-sub">${request.negotiable ? '경험·이동 거리·근무 시간을 고려해 금액을 정해요' : '이 요청은 추가 보상 협상을 받지 않아요'}</span></span></label>
      </div></section>
      ${request.negotiable ? '<div class="cx-btn-col" id="cx-ai" hidden><button type="button" class="cx-btn cx-btn--line cx-btn--sm" id="cx-ai-suggest">✨ AI 제안 금액 추천</button><div class="cx-ai-result" id="cx-ai-result" aria-live="polite" hidden></div></div>' : ''}
      <section class="cx-section" id="cx-proposal"><h2 class="cx-label">희망 추가 보상</h2>
        <div class="cx-stepper"><button type="button" class="cx-step-btn" id="cx-minus" aria-label="1,000원 줄이기">−</button><label class="cx-step-value"><input name="proposedExtra" inputmode="numeric" autocomplete="off" aria-label="희망 추가 보상"></label><button type="button" class="cx-step-btn" id="cx-plus" aria-label="1,000원 늘리기">+</button></div>
        <p class="cx-error" id="cx-extra-error" aria-live="polite"></p>
        <div><input class="cx-range" type="range" name="extraRange" min="0" max="${sliderMax}" step="1000" aria-label="희망 추가 보상 조절"><div class="cx-range-axis"><span>0원</span><span>${won(sliderMax)}</span></div></div>
        <div class="cx-chips"${quick.length ? '' : ' hidden'}>${quick.map(value => `<button type="button" class="cx-chip" data-quick="${value}" aria-pressed="false">${plus(value).replace('원', '')}</button>`).join('')}</div>
        <p class="cx-note">1,000원 단위로 제안해요. 다른 지원자의 제안 금액은 공개되지 않아요.</p>
      </section>
      <dl class="cx-kv cx-kv--box cx-num" aria-live="polite"><dt>기본 급여</dt><dd>${won(base)} · 사업주 지급</dd><dt>추가 보상</dt><dd id="cx-sum-extra"></dd><dt>예상 총 보상</dt><dd id="cx-sum-total"></dd><dt>시간당 환산</dt><dd id="cx-sum-hourly"></dd></dl>
      <section class="cx-section"><h2 class="cx-label">제안 사유 (선택)</h2><div class="cx-input"><input name="message" maxlength="500" placeholder="예) 카페 마감 경력 2년이에요." value="${esc(previous?.message || '')}" aria-label="제안 사유"></div></section>
      <p class="cx-note">확정 전까지 다시 제안하거나 철회할 수 있어요. 최저가로 자동 선정되지 않고 요청자가 직접 골라요.${previous?.ownerApproved === true ? '<br>보상을 바꾸면 사장님 승인을 다시 받아야 해요.' : ''}</p>
      <p class="cx-error" id="cx-application-error" role="alert"></p>
      <div class="cx-bottom"><button type="submit" class="cx-btn" id="cx-submit"></button></div>
    </form>`}`;
  if (locked) { page.querySelector('#cx-locked-back').onclick = () => nav(closed ? 's01' : 's13'); return; }

  const form = page.querySelector('form');
  const input = form.elements.proposedExtra;
  const range = form.elements.extraRange;
  const reason = page.querySelector('#cx-extra-error');
  // 0원 이상·상한 이하로 맞추고, 잘랐으면 그 이유를 칸 아래에 보여 준다.
  const limit = value => {
    if (value < 0) { reason.textContent = '추가 보상은 0원보다 적게 제안할 수 없어요.'; return 0; }
    if (value > cap) { reason.textContent = capReason; return cap; }
    reason.textContent = '';
    return value;
  };
  let proposal = limit(Math.round(Number(initialProposal) || 0));
  const proposing = () => form.elements.offerMode.value === 'propose';
  const getExtra = () => proposing() ? proposal : initialExtra;
  const selectAll = () => input.setSelectionRange(0, input.value.length);
  const update = (formatInput = true) => {
    page.querySelector('#cx-proposal').hidden = !proposing();
    // 칸에 포커스가 있으면 서식("+35,000원") 대신 숫자만 넣고 전체 선택해, 이어 치면 새 금액으로 바뀌게 한다.
    if (formatInput && document.activeElement === input) { input.value = proposal ? String(proposal) : ''; selectAll(); }
    else if (formatInput) input.value = plus(proposal);
    range.value = Math.min(proposal, sliderMax);
    page.querySelectorAll('[data-quick]').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.quick) === proposal)));
    const extra = getExtra();
    const total = base + extra;
    page.querySelector('#cx-sum-extra').textContent = `${plus(extra)} · 요청자 지급`;
    page.querySelector('#cx-sum-total').textContent = won(total);
    page.querySelector('#cx-sum-hourly').textContent = hours > 0 ? `약 ${won(Math.round(total / hours / 10) * 10)} (휴게 제외 ${Math.round(hours * 10) / 10}시간)` : '—';
    page.querySelector('#cx-submit').textContent = proposing() ? `${won(extra)}으로 제안하기` : '제시된 보상으로 지원하기';
  };
  const setProposal = value => { proposal = limit(Math.round(Number(value) || 0)); update(); };
  form.querySelectorAll('[name=offerMode]').forEach(radio => { radio.onchange = () => update(); });
  page.querySelector('#cx-minus').onclick = () => setProposal(Math.ceil(proposal / 1000) * 1000 - 1000);
  page.querySelector('#cx-plus').onclick = () => setProposal(Math.floor(proposal / 1000) * 1000 + 1000);
  range.oninput = () => setProposal(range.value);
  page.querySelectorAll('[data-quick]').forEach(button => { button.onclick = () => setProposal(button.dataset.quick); });
  // 서식이 남은 채로 입력이 들어오면(포커스 이벤트를 놓친 경우) 뒤에 이어 붙이지 않고 새로 친 값으로 바꾼다.
  let replaceWith = null;
  input.addEventListener('beforeinput', event => {
    replaceWith = /^\d*$/.test(input.value) ? null : String(event.data ?? event.dataTransfer?.getData('text/plain') ?? '');
  });
  input.oninput = () => {
    const raw = replaceWith ?? input.value;
    const caretAt = replaceWith === null ? input.selectionStart ?? raw.length : raw.length;
    replaceWith = null;
    const digits = raw.replace(/\D/g, '');
    const caret = raw.slice(0, caretAt).replace(/\D/g, '').length;
    const typed = Number(digits.slice(0, 12)) || 0;
    proposal = limit(typed);
    if (digits !== raw && !reason.textContent) reason.textContent = '숫자만 입력할 수 있어요.';
    const shown = digits === '' ? '' : String(proposal);
    if (input.value !== shown) {
      input.value = shown;
      if (proposal === typed && shown === digits) input.setSelectionRange(caret, caret);
    }
    update(false);
  };
  let keepSelection = false;
  input.onfocus = () => { input.value = proposal ? String(proposal) : ''; selectAll(); keepSelection = true; };
  // 클릭으로 포커스했을 때 마우스를 떼며 전체 선택이 풀리지 않게 한 번만 막는다.
  input.onmouseup = event => { if (keepSelection) event.preventDefault(); keepSelection = false; };
  input.onkeydown = () => { keepSelection = false; };
  input.onblur = () => { keepSelection = false; update(); };
  update();

  // ✨ AI 제안 금액: ai.js를 동적으로 불러오고, 없거나 실패하면 버튼을 숨긴 채 둔다. 요청자 제시액보다 낮게는 넣지 않는다.
  const aiBox = page.querySelector('#cx-ai');
  if (aiBox) loadAi().then(ai => {
    if (!ai || typeof ai.suggestExtra !== 'function' || !page.isConnected) return;
    aiBox.hidden = false;
    const button = aiBox.querySelector('#cx-ai-suggest');
    const result = aiBox.querySelector('#cx-ai-result');
    button.onclick = async () => {
      button.disabled = true;
      button.textContent = 'AI가 계산하는 중…';
      try {
        const suggestion = await ai.suggestExtra(request);
        if (!page.isConnected) return;
        const amount = Math.round((Number(suggestion?.amount) || 0) / 1000) * 1000;
        const chance = Math.round(Number(suggestion?.fillChance) || 0);
        const raise = Math.min(amount, cap) > initialExtra;
        if (raise) { form.elements.offerMode.value = 'propose'; setProposal(amount); }
        const filled = raise && proposal !== amount ? `추천 금액이 상한을 넘어 ${plus(proposal)}을 넣었어요. 직접 고칠 수 있어요.` : '추천 금액을 넣었어요. 직접 고칠 수 있어요.';
        result.innerHTML = `<p><span class="cx-strong">AI 제안 ${plus(raise ? amount : initialExtra)}</span> · 선택될 확률 약 ${chance}% · 적정 범위 ${won(suggestion?.low)}–${won(suggestion?.high)}</p><p class="cx-note">${esc(suggestion?.reason || '')}</p><p class="cx-note">${esc(suggestion?.source || 'AI 추천(시뮬레이션)')} · ${raise ? filled : `요청자 제시 추가 보상 ${won(initialExtra)}이 이미 AI 적정가 이상이에요. 제시된 보상으로 지원을 권해요.`}</p>`;
        result.hidden = false;
        button.textContent = '✨ AI 제안 금액 다시 추천';
      } catch (error) {
        console.warn('[s06] AI 추천 실패', error);
        aiBox.hidden = true;
        toast('AI 추천을 불러오지 못했어요.', 'error');
      } finally {
        button.disabled = false;
      }
    };
  });

  form.onsubmit = event => {
    event.preventDefault();
    const extra = getExtra();
    const error = message => { page.querySelector('#cx-application-error').textContent = message; };
    const latest = store.get().requests.find(item => item.id === request.id);
    if (!latest || closedStatuses.includes(latest.status) || (latest.deadline && new Date(latest.deadline).getTime() <= Date.now())) return error('모집이 마감되어 지원할 수 없어요.');
    if (!Number.isSafeInteger(extra) || extra < 0) return error('추가 보상은 0원 이상의 금액으로 입력해 주세요.');
    if (extra > capOf(latest)) return error(capReason);
    if (proposing() && extra % 1000) return error('추가 보상은 1,000원 단위로 제안해 주세요.');
    if (!latest.negotiable && extra !== Number(latest.extraPay || 0)) return error('이 요청은 제시된 보상으로만 지원할 수 있어요.');
    const message = form.elements.message.value.trim();
    form.querySelector('[type=submit]').disabled = true;
    if (server.on) {
      // 서버 모드: 서버가 지원(또는 재제안)·알림을 처리한다
      server.run(a => a.requests.apply(request.id, { proposedExtra: extra, message, workerId }), m => { form.querySelector('[type=submit]').disabled = false; error(m); }).then(ok => {
        if (!ok) return;
        toast(previous ? '새로운 지원 조건을 보냈어요.' : '지원이 완료됐어요. 요청자에게 알림을 보냈어요.');
        nav('a05w', { id: request.id });
      });
      return;
    }
    store.set(next => {
      // 근무자 기록이 없으면 임시(draft) 기록만 만든다. S05에서 처음 등록처럼 기본값으로 시작하게 하기 위해서다 (QA #13).
      if (!next.workers.some(item => item.id === workerId)) {
        next.workers.push({ id: workerId, userId: next.me.id, name: next.me.name, region: next.me.region || '', radiusKm: next.me.radiusKm || 5, categories: next.me.categories || [], expYears: next.me.expYears || 0, certs: next.me.certs || [], slots: [], minHours: 1, minHourly: MIN_HOURLY, mode: 'normal', arriveMin: 30, trust: next.me.trust || 0, public: false, draft: true });
      }
      const prior = next.applications.find(item => item.requestId === request.id && item.workerId === workerId);
      if (prior) {
        if (prior.proposedExtra !== extra) prior.ownerApproved = null;
        prior.proposedExtra = extra;
        prior.message = message;
        prior.updatedAt = nowIso();
      } else next.applications.push({ id: uid('a'), requestId: request.id, workerId, proposedExtra: extra, message, ownerApproved: null, selected: false, agreed: false, createdAt: nowIso() });
      notify(next, request.requesterId, prior ? `새로운 보상이 제안됐어요. (${request.shop})` : `새로운 대타 지원자가 있어요. (${request.shop})`);
    });
    toast(previous ? '새로운 지원 조건을 보냈어요.' : '지원이 완료됐어요. 요청자에게 알림을 보냈어요.');
    nav('a05w', { id: request.id });
  };
}
