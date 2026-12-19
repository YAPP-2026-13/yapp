import { store } from '../store.js';
import { won, nav, toast } from '../ui.js';
import { setup, esc, uid, slotRanges, slotsHtml, emptyState, MIN_HOURLY } from './s05.js';

export const title = '근무 제안';

export default function render(root, params) {
  const page = setup(root);
  const state = store.get();
  const worker = state.workers.find(item => item.id === (params.get('id') || params.get('workerId')));
  if (!worker) { emptyState(page, '근무자를 찾을 수 없어요'); return; }
  const own = worker.id === state.me.workerId || worker.id === state.me.id || worker.userId === state.me.id;
  if (worker.public === false && !own) { emptyState(page, '비공개 근무 조건이에요'); return; }
  const sentOffer = state.offers.find(item => item.id === params.get('offer') && item.workerId === worker.id && item.fromId === state.me.id);
  if (sentOffer) {
    page.innerHTML = `<section class="cx-card cx-result"><div class="cx-success" aria-hidden="true">✓</div><div class="cx-eyebrow">OFFER SENT</div><h1>근무 제안을 보냈어요</h1><p class="cx-muted">${esc(worker.name)} 님에게 알림을 보냈어요.<br>조건을 확인하면 응답을 받을 수 있어요.</p><div class="cx-total"><div class="cx-row"><span>${esc(sentOffer.date?.slice(5).replace('-', '/'))} · ${sentOffer.hours}시간</span><strong>${won(sentOffer.pay)}</strong></div></div><button class="cx-btn" id="cx-offer-transactions">내 거래 확인하기</button><button class="cx-btn cx-btn--secondary" id="cx-offer-profile">근무자 프로필로 돌아가기</button></section>`;
    page.querySelector('#cx-offer-transactions').onclick = () => nav('s13', { tab: 'offers' });
    page.querySelector('#cx-offer-profile').onclick = () => nav('s14', { id: worker.id });
    return;
  }
  const days = slotRanges(worker.slots);
  const minHours = Number(worker.minHours) || 1;
  const initialDay = days.find(day => day.ranges.some(range => range.end - range.start >= minHours)) || days[0];
  const initialRange = initialDay?.ranges.find(range => range.end - range.start >= minHours) || initialDay?.ranges[0];
  const start = initialRange?.start ?? 18;
  const end = initialRange?.end ?? 22;
  const initialHourly = Math.max(MIN_HOURLY, Number(worker.minHourly) || MIN_HOURLY);
  const hourOptions = (startHour, endHour, selected) => Array.from({ length: endHour - startHour + 1 }, (_, index) => { const hour = startHour + index; return `<option value="${hour}" ${hour === selected ? 'selected' : ''}>${String(hour).padStart(2, '0')}:00${hour === 24 ? ' (자정)' : ''}</option>`; }).join('');
  page.innerHTML = `<header class="cx-hero"><div class="cx-eyebrow">A GOOD SHIFT STARTS HERE</div><h1>${esc(worker.name)} 님께<br>근무를 제안해요</h1><p class="cx-muted">급여와 시간을 정하고 함께 일하고 싶은 이유를 남겨주세요.</p></header>
    <section class="cx-card"><div class="cx-profile"><span class="cx-avatar" aria-hidden="true">${esc([...worker.name || '근'][0])}</span><div class="cx-profile-copy"><h2>${esc(worker.name)} 님</h2><p class="cx-muted">희망 시급 ${won(worker.minHourly || MIN_HOURLY)} · ${minHours}시간 이상</p></div></div>${slotsHtml(worker.slots)}</section>
    <form class="cx-stack" id="cx-direct-offer"><section class="cx-card"><h2>제안할 근무 시간</h2><label class="cx-field"><span>근무 날짜</span><select name="date">${(days.length ? days : [{ date: '2026-12-24' }, { date: '2026-12-25' }]).map(day => `<option value="${esc(day.date)}" ${day.date === initialDay?.date ? 'selected' : ''}>${esc(day.date.replaceAll('-', '.'))}</option>`).join('')}</select></label><div class="cx-grid2"><label class="cx-field"><span>시작 시간</span><select name="start">${hourOptions(0, 23, start)}</select></label><label class="cx-field"><span>종료 시간</span><select name="end">${hourOptions(1, 24, end)}</select></label></div><p class="cx-muted cx-small">등록된 가능 시간 안에서 ${minHours}시간 이상 제안해 주세요.</p></section>
      <section class="cx-card"><h2>급여와 제안 메시지</h2><label class="cx-field"><span>제안 시급 (원)</span><input type="number" name="hourly" min="${initialHourly}" max="10000000" step="1" inputmode="numeric" value="${initialHourly}" required aria-describedby="cx-offer-wage"><span class="cx-muted cx-small" id="cx-offer-wage">최저 시급과 근무자 희망 조건을 반영해 ${won(initialHourly)} 이상 제안해 주세요.</span></label><label class="cx-field"><span>근무 제안 메시지</span><textarea name="message" maxlength="1000" required placeholder="매장 위치, 맡길 업무와 준비물을 알려주세요. 예: 홍대입구역 3번 출구 카페에서 음료 제조와 마감을 부탁드려요."></textarea></label></section>
      <section class="cx-total" aria-live="polite" aria-atomic="true"><div class="cx-row"><span>제안 근무 시간</span><strong id="cx-offer-hours"></strong></div><div class="cx-row"><span>제안 총급여</span><output class="cx-amount" id="cx-offer-total"></output></div></section><p class="cx-notice">${store.role === 'owner' ? '사업주' : '대타 요청자'}의 제안으로 전달돼요. 근무자가 조건을 확인하고 수락한 뒤 확정 절차를 진행해요.</p><p class="cx-error" id="cx-offer-error" role="alert"></p><button type="submit" class="cx-btn">근무 제안 보내기 <span aria-hidden="true">→</span></button></form>`;
  const form = page.querySelector('form');
  const updateTotal = () => {
    const hours = Number(form.elements.end.value) - Number(form.elements.start.value);
    const hourly = Number(form.elements.hourly.value);
    page.querySelector('#cx-offer-hours').textContent = hours > 0 ? `${hours}시간` : '시간을 확인해 주세요';
    page.querySelector('#cx-offer-total').textContent = hours > 0 && Number.isFinite(hourly) && hourly >= 0 ? won(hours * hourly) : '—';
  };
  form.oninput = updateTotal;
  form.onchange = updateTotal;
  form.elements.date.onchange = () => {
    const day = days.find(item => item.date === form.elements.date.value);
    const range = day?.ranges.find(item => item.end - item.start >= minHours) || day?.ranges[0];
    if (range) { form.elements.start.value = range.start; form.elements.end.value = range.end; }
    updateTotal();
  };
  updateTotal();
  form.onsubmit = event => {
    event.preventDefault();
    const date = form.elements.date.value;
    const startHour = Number(form.elements.start.value);
    const endHour = Number(form.elements.end.value);
    const hours = endHour - startHour;
    const hourly = Number(form.elements.hourly.value);
    const message = form.elements.message.value.trim();
    const offeredSlots = Array.from({ length: Math.max(0, hours) }, (_, index) => `${date}T${String(startHour + index).padStart(2, '0')}`);
    let error = '';
    if (hours < minHours) error = `종료 시간은 시작 시간 이후여야 하며, ${minHours}시간 이상 제안해야 해요.`;
    else if (!worker.slots?.length || !offeredSlots.every(slot => worker.slots.includes(slot))) error = '근무자가 등록한 가능 시간 안에서 제안해 주세요.';
    else if (!Number.isSafeInteger(hourly) || hourly < initialHourly) error = `제안 시급은 ${won(initialHourly)} 이상이어야 해요.`;
    else if (!message) error = '매장과 업무를 알 수 있도록 제안 메시지를 입력해 주세요.';
    if (error) { page.querySelector('#cx-offer-error').textContent = error; return; }
    const offer = { id: uid('o'), workerId: worker.id, fromId: state.me.id, fromName: store.role === 'owner' ? (state.owner?.shop || state.me.name) : state.me.name, fromRole: store.role === 'owner' ? 'owner' : 'requester', pay: hourly * hours, hours, message, status: 'pending', date, start: `${String(startHour).padStart(2, '0')}:00`, end: `${String(endHour).padStart(2, '0')}:00`, hourly };
    form.querySelector('[type=submit]').disabled = true;
    store.set(next => {
      next.offers.push(offer);
      next.notifications.push({ id: uid('n'), to: worker.id, text: `${state.me.name} 님이 ${won(offer.pay)}의 근무를 제안했어요.`, at: new Date().toISOString(), read: false });
    });
    toast('근무 제안을 보냈어요.');
    nav('s15', { id: worker.id, offer: offer.id });
  };
}
