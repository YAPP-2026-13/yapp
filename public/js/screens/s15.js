import { store, nowIso } from '../store.js';
import { won, nav, toast } from '../ui.js';
import { setup, esc, uid, slotRanges, rangesText, emptyState, notify, maskName, dayLabel, hh, MIN_HOURLY, MAIN_DATE } from './s05.js';

// S15 근무 제안 — 피그마 와이어프레임 v0.2 (노드 38:880)
export const title = '근무 제안';
const hourOf = time => Number.parseInt(String(time || ''), 10);

export default function render(root, params) {
  const page = setup(root);
  const state = store.get();
  const worker = state.workers.find(item => item.id === (params.get('id') || params.get('workerId')));
  if (!worker) { emptyState(page, '근무자를 찾을 수 없어요'); return; }
  const own = worker.id === state.me.workerId || worker.id === state.me.id || worker.userId === state.me.id;
  if (worker.public === false && !own) { emptyState(page, '비공개 근무 조건이에요'); return; }
  const shown = own ? worker.name : maskName(worker.name);
  const isOwner = store.role === 'owner';
  const fromName = isOwner ? (state.owner?.shop || state.me.name) : state.me.name;
  const sentOffer = state.offers.find(item => item.id === params.get('offer') && item.workerId === worker.id && item.fromId === state.me.id);
  if (sentOffer) {
    page.innerHTML = `<section class="cx-result"><div class="cx-result-mark" aria-hidden="true">✓</div><h1>근무 제안을 보냈어요</h1><p class="cx-sub">${esc(shown)}님에게 알림을 보냈어요.<br>근무자가 수락하고 사장님이 승인하면 거래가 확정돼요.</p></section>
      <dl class="cx-kv cx-kv--box cx-num"><dt>근무</dt><dd>${esc(dayLabel(sentOffer.date))} ${esc(sentOffer.start)}–${esc(sentOffer.end)} · ${sentOffer.hours}시간</dd><dt>총보상</dt><dd>${won(sentOffer.pay)}</dd></dl>
      <div class="cx-btn-col"><button class="cx-btn" id="cx-offer-transactions">내 거래 확인하기</button><button class="cx-btn cx-btn--line" id="cx-offer-profile">근무자 프로필로 돌아가기</button></div>`;
    page.querySelector('#cx-offer-transactions').onclick = () => nav('s13', { tab: 'offers' });
    page.querySelector('#cx-offer-profile').onclick = () => nav('s14', { id: worker.id });
    return;
  }

  const days = slotRanges(worker.slots);
  const minHours = Number(worker.minHours) || 1;
  const minHourly = Math.max(MIN_HOURLY, Number(worker.minHourly) || MIN_HOURLY);
  const myRequest = isOwner ? null : state.requests.filter(item => item.requesterId === state.me.id && item.status === 'recruiting')
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))[0];
  const availableHours = date => [...new Set((worker.slots || []).filter(slot => slot.startsWith(`${date}T`)).map(slot => Number(slot.slice(11, 13))))].sort((a, b) => a - b);
  const defaultDate = (myRequest && availableHours(myRequest.date).length ? myRequest.date : null) || days.find(day => day.date === MAIN_DATE)?.date || days[0]?.date || MAIN_DATE;
  const summaryRange = rangesText(worker.slots, defaultDate) || '등록된 시간 없음';
  const payWish = worker.payType === 'total' ? `희망 총보상 ${won(worker.minTotal || 0)} 이상` : `희망 시급 ${won(minHourly)} 이상`;

  page.innerHTML = `
    <section class="cx-box"><p class="cx-box-title">${esc(shown)}님에게 제안해요</p><p class="cx-note cx-num">가능 ${esc(summaryRange.replaceAll(' – ', '–'))} · ${payWish}</p></section>
    <form class="cx-form" id="cx-direct-offer" novalidate>
      <section class="cx-section"><h2 class="cx-label">어떤 근무를 제안할까요?</h2><div class="cx-options">
        ${myRequest ? `<label class="cx-option"><input class="cx-radio" type="radio" name="kind" value="request" checked><span class="cx-option-body"><span class="cx-option-title">내 대타 요청 · ${esc(myRequest.shop)}</span><span class="cx-option-sub">${esc(dayLabel(myRequest.date).split(' ')[0])} ${esc(myRequest.start)}–${esc(myRequest.end)} · ${esc(String(myRequest.tasks || '').split(',').slice(0, 2).join(',').trim() || myRequest.category || '')}</span></span></label>` : ''}
        <label class="cx-option"><input class="cx-radio" type="radio" name="kind" value="new" ${myRequest ? '' : 'checked'}><span class="cx-option-body"><span class="cx-option-title">새 근무 조건 작성</span><span class="cx-option-sub">사장님이 직접 인력을 찾을 때</span></span></label>
      </div></section>
      <section class="cx-section">
        ${days.length > 1 ? `<label class="cx-field"><span class="cx-label">근무 날짜</span><span class="cx-input"><select name="date">${days.map(day => `<option value="${esc(day.date)}" ${day.date === defaultDate ? 'selected' : ''}>${esc(dayLabel(day.date))}</option>`).join('')}</select></span></label>` : `<input type="hidden" name="date" value="${esc(defaultDate)}">`}
        <div class="cx-grid2"><label class="cx-field"><span class="cx-label">시작</span><span class="cx-input"><select name="start" aria-label="시작 시간"></select></span></label><label class="cx-field"><span class="cx-label">종료</span><span class="cx-input"><select name="end" aria-label="종료 시간"></select></span></label></div>
        <p class="cx-note">근무자가 가능한 시간 안에서만 고를 수 있어요.</p>
      </section>
      <section class="cx-outline" style="gap:12px;padding:16px">
        <dl class="cx-kv cx-num" id="cx-base-fixed"><dt>기본 급여</dt><dd id="cx-base-text"></dd></dl>
        <label class="cx-field" id="cx-base-edit"><span class="cx-label">기본 급여 (사업주 지급)</span><span class="cx-input"><input name="basePay" inputmode="numeric" type="number" min="0" step="1000" aria-label="기본 급여"><span class="cx-input-suffix">원</span></span></label>
        <label class="cx-field"><span class="cx-label">추가 보상 (내가 지급)</span><span class="cx-input"><input name="extraPay" inputmode="numeric" type="number" min="0" step="1000" placeholder="+20,000" aria-label="추가 보상"><span class="cx-input-suffix">원</span></span></label>
        <dl class="cx-kv cx-num"><dt>총보상</dt><dd class="cx-strong" id="cx-offer-total"></dd></dl>
        <p class="cx-warn" id="cx-offer-warn" hidden><span class="cx-warn-dot" aria-hidden="true">!</span><span></span></p>
      </section>
      <section class="cx-section"><h2 class="cx-label">메시지 (선택)</h2><div class="cx-input"><input name="message" maxlength="500" placeholder="예) 오픈 경험이 있으면 좋아요" aria-label="메시지"></div></section>
      <p class="cx-error" id="cx-offer-error" role="alert"></p>
      <div class="cx-bottom"><p class="cx-bottom-note">근무자가 수락하고 사장님이 승인하면 거래가 확정돼요</p><button type="submit" class="cx-btn">제안 보내기</button></div>
    </form>`;

  const form = page.querySelector('form');
  const el = form.elements;
  const kind = () => (myRequest && el.kind.value === 'request' ? 'request' : 'new');
  const fillHours = (preferStart, preferEnd) => {
    const hours = availableHours(el.date.value);
    el.start.innerHTML = hours.map(hour => `<option value="${hour}">${hh(hour)}</option>`).join('');
    el.end.innerHTML = hours.map(hour => `<option value="${hour + 1}">${hour + 1 === 24 ? '24:00 (자정)' : hh(hour + 1)}</option>`).join('');
    const ranges = slotRanges(worker.slots).find(day => day.date === el.date.value)?.ranges || [];
    const range = ranges.find(item => item.end - item.start >= minHours) || ranges[0];
    const start = hours.includes(preferStart) ? preferStart : range?.start;
    const end = hours.includes((preferEnd ?? 0) - 1) && preferEnd > start ? preferEnd : range?.end;
    if (start != null) el.start.value = start;
    if (end != null) el.end.value = end;
    form.querySelector('[type=submit]').disabled = !hours.length;
  };
  const hoursNow = () => Number(el.end.value) - Number(el.start.value);
  const base = () => (kind() === 'request' ? Number(myRequest.basePay) || 0 : Number(el.basePay.value) || 0);
  const update = () => {
    const request = kind() === 'request';
    page.querySelector('#cx-base-fixed').hidden = !request;
    page.querySelector('#cx-base-edit').hidden = request;
    if (request) page.querySelector('#cx-base-text').textContent = `${won(myRequest.basePay)} · 사업주 지급`;
    const hours = hoursNow();
    const total = base() + (Number(el.extraPay.value) || 0);
    page.querySelector('#cx-offer-total').textContent = won(total);
    const desired = worker.payType === 'total' ? Number(worker.minTotal) || 0 : hours * minHourly;
    const warn = page.querySelector('#cx-offer-warn');
    warn.hidden = !(hours > 0 && total < desired);
    warn.lastElementChild.textContent = `희망 보상(${hours}시간 · ${won(desired)})보다 ${won(desired - total)} 적어요`;
  };
  const applyKind = () => {
    if (kind() === 'request') {
      if ([...(el.date.options || [])].some(option => option.value === myRequest.date)) el.date.value = myRequest.date;
      fillHours(hourOf(myRequest.start), hourOf(myRequest.end));
      el.extraPay.value = Number(myRequest.extraPay) || 0;
    } else {
      fillHours();
      el.basePay.value = Math.max(0, hoursNow()) * minHourly;
      el.extraPay.value = 0;
    }
    update();
  };
  form.querySelectorAll('[name=kind]').forEach(radio => { radio.onchange = applyKind; });
  if (el.date.tagName === 'SELECT') el.date.onchange = () => { fillHours(); update(); };
  form.oninput = update;
  form.onchange = event => { if (event.target.name !== 'kind' && event.target.name !== 'date') update(); };
  applyKind();

  form.onsubmit = event => {
    event.preventDefault();
    const date = el.date.value;
    const startHour = Number(el.start.value);
    const endHour = Number(el.end.value);
    const hours = endHour - startHour;
    const basePay = base();
    const extraPay = Number(el.extraPay.value) || 0;
    const total = basePay + extraPay;
    const message = el.message.value.trim();
    const offeredSlots = Array.from({ length: Math.max(0, hours) }, (_, index) => `${date}T${String(startHour + index).padStart(2, '0')}`);
    let error = '';
    if (!worker.slots?.length) error = '근무자가 등록한 가능 시간이 없어요.';
    else if (hours < minHours) error = `종료 시간은 시작 시간 이후여야 하며, ${minHours}시간 이상 제안해야 해요.`;
    else if (!offeredSlots.every(slot => worker.slots.includes(slot))) error = '근무자가 등록한 가능 시간 안에서 이어지는 시간만 제안할 수 있어요.';
    else if (!Number.isSafeInteger(basePay) || !Number.isSafeInteger(extraPay) || basePay < 0 || extraPay < 0) error = '급여는 0원 이상의 금액으로 입력해 주세요.';
    else if (total / hours < MIN_HOURLY) error = `총보상이 최저 시급 ${won(MIN_HOURLY)} × ${hours}시간보다 적어요.`;
    if (error) { page.querySelector('#cx-offer-error').textContent = error; return; }
    const offer = { id: uid('o'), workerId: worker.id, fromId: state.me.id, fromName, fromRole: isOwner ? 'owner' : 'requester', requestId: kind() === 'request' ? myRequest.id : undefined, basePay, extraPay, pay: total, hours, hourly: Math.round(total / hours), message, status: 'pending', date, start: hh(startHour), end: hh(endHour), createdAt: nowIso() };
    form.querySelector('[type=submit]').disabled = true;
    store.set(next => {
      next.offers.push(offer);
      // 사업주 제안이면 개인 이름이 아니라 매장 이름으로 알린다 (QA #17).
      notify(next, worker.id, isOwner ? `${fromName}에서 ${won(offer.pay)}의 근무를 제안했어요.` : `${fromName} 님이 ${won(offer.pay)}의 근무를 제안했어요.`);
    });
    toast('근무 제안을 보냈어요.');
    nav('s15', { id: worker.id, offer: offer.id });
  };
}
