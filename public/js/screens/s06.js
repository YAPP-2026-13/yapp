import { store, DEAL_STEPS, DEAL_END } from '../store.js';
import { won, nav, toast, loadAi } from '../ui.js';
import { setup, esc, uid, emptyState, MIN_HOURLY } from './s05.js';

export const title = '대타 지원';
// 상태 이름은 store.js(DEAL_STEPS·DEAL_END)를 따른다: 근무 확정(confirmed) 이후 단계와 취소·만료는 지원 마감.
const stepKeys = DEAL_STEPS.map(step => step.key);
const closedStatuses = [...stepKeys.slice(stepKeys.indexOf('confirmed')), ...Object.keys(DEAL_END)];

export default function render(root, params) {
  const page = setup(root);
  const state = store.get();
  const request = state.requests.find(item => item.id === params.get('id'));
  if (!request) { emptyState(page, '대타 요청을 찾을 수 없어요'); return; }
  const workerId = state.me.id;
  const previous = state.applications.find(item => item.requestId === request.id && item.workerId === workerId);
  const initialExtra = Number(request.extraPay) || 0;
  const initialProposal = previous?.proposedExtra ?? initialExtra;
  const deadlinePassed = request.deadline && new Date(request.deadline).getTime() <= Date.now();
  const closed = closedStatuses.includes(request.status) || deadlinePassed;
  const locked = closed || previous?.selected || previous?.agreed;
  page.innerHTML = `
    <header class="cx-hero"><div class="cx-eyebrow">크리스마스 대타</div><h1>${previous ? '지원 조건 변경' : '대타 지원'}</h1><p class="cx-muted">기본 급여는 그대로, 추가 보상을 협의할 수 있어요.</p></header>
    <section class="cx-card"><div class="cx-chip-row"><span class="cx-chip">${esc(request.category)}</span><span class="cx-chip ${request.negotiable ? 'cx-chip--green' : ''}">${request.negotiable ? '보상 협상 가능' : '제시 조건으로 지원'}</span></div><h2>${esc(request.shop)}</h2><p class="cx-muted">${esc(request.address)}</p><div class="cx-row"><span>근무 일시</span><strong>${esc(request.date?.slice(5).replace('-', '/'))} · ${esc(request.start)}–${esc(request.end)}</strong></div><div class="cx-row"><span>휴게시간</span><strong>${Number(request.breakMin) || 0}분</strong></div><div class="cx-divider"></div><div class="cx-row"><span>사업주 기본 급여</span><strong>${won(request.basePay)}</strong></div><div class="cx-row"><span>요청자 추가 보상</span><strong>${won(initialExtra)}</strong></div></section>
    ${locked ? `<section class="cx-notice">${closed ? '모집이 마감된 요청이에요. 새로운 대타 요청을 확인해 주세요.' : '최종 선택된 지원이에요. 내 거래에서 다음 단계를 확인해 주세요.'}</section><button class="cx-btn" id="cx-locked-back">${closed ? '대타 목록 보기' : '내 거래 확인하기'}</button>` : `
    <form class="cx-stack" id="cx-application">
      <section class="cx-card"><h2>어떤 조건으로 지원할까요?</h2><div class="cx-option-group"><label class="cx-choice"><input type="radio" name="offerMode" value="accept" ${initialProposal === initialExtra || !request.negotiable ? 'checked' : ''}><span class="cx-choice-body"><strong>조건 그대로 수락</strong><span class="cx-muted cx-small">추가 보상 ${won(initialExtra)} 포함, 총 ${won(Number(request.basePay) + initialExtra)}</span></span></label>
        <label class="cx-choice"><input type="radio" name="offerMode" value="propose" ${initialProposal !== initialExtra && request.negotiable ? 'checked' : ''} ${request.negotiable ? '' : 'disabled'}><span class="cx-choice-body"><strong>추가 보상 제안</strong><span class="cx-muted cx-small">${request.negotiable ? '받고 싶은 추가 보상의 전체 금액을 입력해요' : '이 요청은 추가 보상 협상을 받지 않아요'}</span></span></label></div>
        ${request.negotiable ? '<div class="cx-ai" id="cx-ai" hidden><button type="button" class="cx-btn cx-btn--ai" id="cx-ai-suggest">✨ AI 제안 금액 추천</button><div class="cx-ai-result" id="cx-ai-result" aria-live="polite" hidden></div></div>' : ''}
        <label class="cx-field" id="cx-proposal-field"><span>희망 추가 보상 (원)</span><input type="number" name="proposedExtra" min="0" max="100000000" step="1" inputmode="numeric" value="${esc(initialProposal)}"><span class="cx-muted cx-small">기본 급여에 이 금액을 더해 총보상을 계산해요.</span></label>
        <label class="cx-field"><span>요청자에게 한마디 <span class="cx-muted">선택</span></span><textarea name="message" maxlength="500" placeholder="업무 경험이나 근무 가능 여부를 알려주세요.">${esc(previous?.message || '')}</textarea></label>
      </section>
      <section class="cx-total" aria-live="polite" aria-atomic="true"><div class="cx-row"><span>기본 급여</span><strong>${won(request.basePay)}</strong></div><div class="cx-row"><span>제안 추가 보상</span><strong id="cx-extra-total"></strong></div><div class="cx-row"><span>내 제안 총보상</span><output class="cx-amount" id="cx-pay-total"></output></div></section>
      <p class="cx-notice">사업주 승인 후 요청자가 최종 근무자를 선택해요. 마지막으로 근무 조건에 동의하면 거래가 확정돼요.${previous?.ownerApproved === true ? '<br>보상을 변경하면 사업주 승인을 다시 받아야 해요.' : ''}</p>
      <p class="cx-error" id="cx-application-error" role="alert"></p><button type="submit" class="cx-btn">${previous ? '지원 조건 다시 보내기' : '지원하고 보상 제안 보내기'} <span aria-hidden="true">→</span></button>
    </form>`}`;
  if (locked) { page.querySelector('#cx-locked-back').onclick = () => nav(closed ? 's01' : 's13'); return; }
  const form = page.querySelector('form');
  const proposedInput = form.elements.proposedExtra;
  const getExtra = () => form.elements.offerMode.value === 'propose' ? Number(proposedInput.value) : initialExtra;
  const updateTotal = () => {
    const proposing = form.elements.offerMode.value === 'propose';
    page.querySelector('#cx-proposal-field').hidden = !proposing;
    proposedInput.disabled = !proposing;
    proposedInput.required = proposing;
    const extra = getExtra();
    const valid = Number.isFinite(extra) && extra >= 0;
    page.querySelector('#cx-extra-total').textContent = valid ? won(extra) : '금액을 확인해 주세요';
    page.querySelector('#cx-pay-total').textContent = valid ? won(Number(request.basePay) + extra) : '—';
  };
  form.oninput = updateTotal;
  form.onchange = updateTotal;
  updateTotal();
  // ✨ AI 제안 금액: ai.js를 동적으로 불러오고, 없거나 실패하면 버튼을 숨긴 채 둔다.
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
        const amount = Math.max(0, Math.round(Number(suggestion?.amount) || 0));
        const chance = Math.round(Number(suggestion?.fillChance) || 0);
        // 요청자 제시액이 이미 AI 적정가 이상이면 낮춰 넣지 않고 조건 그대로 수락을 권한다.
        const raise = amount > initialExtra;
        if (raise) {
          form.elements.offerMode.value = 'propose';
          proposedInput.value = amount;
          updateTotal();
        }
        const note = raise ? '추천 금액을 입력칸에 넣었어요. 직접 고칠 수 있어요.' : `요청자 제시 추가 보상 ${won(initialExtra)}이 이미 AI 적정가 이상이에요. 조건 그대로 수락을 권해요.`;
        result.innerHTML = `<div class="cx-row"><span>AI 제안 추가 보상</span><strong>${won(raise ? amount : initialExtra)}</strong></div><div class="cx-chip-row"><span class="cx-pill ${chance >= 75 ? 'cx-pill--up' : chance >= 55 ? 'cx-pill--gold' : 'cx-pill--down'}">선택될 확률 약 ${chance}%</span><span class="cx-chip">적정 범위 ${won(suggestion?.low)} – ${won(suggestion?.high)}</span></div><p class="cx-muted cx-small">${esc(suggestion?.reason || '')}</p><p class="cx-muted cx-small">${esc(suggestion?.source || 'AI 추천(시뮬레이션)')} · ${note}</p>`;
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
    const latest = store.get().requests.find(item => item.id === request.id);
    if (!latest || closedStatuses.includes(latest.status) || (latest.deadline && new Date(latest.deadline).getTime() <= Date.now())) {
      page.querySelector('#cx-application-error').textContent = '모집이 마감되어 지원할 수 없어요.'; return;
    }
    if (!Number.isSafeInteger(extra) || extra < 0 || extra > 100000000) { page.querySelector('#cx-application-error').textContent = '추가 보상은 0원 이상의 금액으로 입력해 주세요.'; return; }
    if (!latest.negotiable && extra !== Number(latest.extraPay || 0)) { page.querySelector('#cx-application-error').textContent = '현재 요청은 조건 그대로만 지원할 수 있어요.'; return; }
    const message = form.elements.message.value.trim();
    form.querySelector('[type=submit]').disabled = true;
    store.set(next => {
      if (!next.workers.some(item => item.id === workerId)) {
        next.workers.push({ id: workerId, userId: next.me.id, name: next.me.name, region: next.me.region || '', radiusKm: next.me.radiusKm || 5, categories: next.me.categories || [], expYears: next.me.expYears || 0, certs: next.me.certs || [], slots: [], minHours: 1, minHourly: MIN_HOURLY, mode: 'normal', arriveMin: 30, trust: next.me.trust || 0, public: false });
      }
      const prior = next.applications.find(item => item.requestId === request.id && item.workerId === workerId);
      if (prior) {
        if (prior.proposedExtra !== extra) prior.ownerApproved = null;
        prior.proposedExtra = extra;
        prior.message = message;
      } else next.applications.push({ id: uid('a'), requestId: request.id, workerId, proposedExtra: extra, message, ownerApproved: null, selected: false, agreed: false });
      next.notifications.push({ id: uid('n'), to: request.requesterId, text: prior ? `${request.shop} 대타에 새로운 보상이 제안됐어요.` : `${request.shop}에 새로운 대타 지원자가 있어요.`, at: new Date().toISOString(), read: false });
    });
    toast(previous ? '새로운 지원 조건을 보냈어요.' : '지원이 완료됐어요. 요청자에게 알림을 보냈어요.');
    nav('s13', { tab: 'applied' });
  };
}
