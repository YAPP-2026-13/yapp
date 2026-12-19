import { store } from '../store.js';
import { won, nav, toast } from '../ui.js';

export const title = '근무 가능 시간 등록';
export const MIN_HOURLY = 10320;
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
export const uid = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export function setup(root) {
  if (!document.querySelector('link[data-codex-screens]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('../../css/codex.css', import.meta.url).href;
    link.dataset.codexScreens = 'true';
    document.head.append(link);
  }
  root.innerHTML = '<div class="cx-page"></div>';
  return root.firstElementChild;
}

export function currentWorker(state) {
  return state.workers.find(worker => worker.id === state.me.id || worker.userId === state.me.id)
    || state.workers.find(worker => worker.id === state.me.workerId);
}

export function slotRanges(slots = []) {
  const days = {};
  [...new Set(slots)].sort().forEach(slot => {
    const [date, time] = slot.split('T');
    const hour = Number(time?.slice(0, 2));
    if (!date || !Number.isInteger(hour) || hour < 0 || hour > 23) return;
    (days[date] ||= []).push(hour);
  });
  return Object.entries(days).map(([date, hours]) => {
    const ranges = [];
    hours.forEach(hour => {
      const last = ranges.at(-1);
      if (last && last.end === hour) last.end = hour + 1;
      else ranges.push({ start: hour, end: hour + 1 });
    });
    return { date, ranges };
  });
}

export function slotsHtml(slots) {
  const days = slotRanges(slots);
  return days.length ? `<div class="cx-timeline">${days.map(day => `<div class="cx-time-row"><strong>${esc(day.date.slice(5).replace('-', '/'))}</strong><div class="cx-slot-list">${day.ranges.map(range => `<span>${String(range.start).padStart(2, '0')}:00 – ${String(range.end).padStart(2, '0')}:00</span>`).join('')}</div></div>`).join('')}</div>` : '<p class="cx-muted">등록된 가능 시간이 없어요.</p>';
}

export function emptyState(page, message, back = 's01') {
  page.innerHTML = `<section class="cx-card cx-result"><div class="cx-eyebrow">SOLO EXCHANGE</div><h1>${esc(message)}</h1><p class="cx-muted">목록에서 다시 선택해 주세요.</p><button class="cx-btn" type="button">목록으로 돌아가기</button></section>`;
  page.querySelector('button').onclick = () => nav(back);
}

export default function render(root) {
  const page = setup(root);
  const state = store.get();
  const existing = currentWorker(state);
  const selected = new Set(existing?.slots || ['2026-12-25T18', '2026-12-25T19', '2026-12-25T20', '2026-12-25T21']);
  const categories = ['카페', '음식점', '판매', '행사', '편의점', '기타'];
  let activeDate = '2026-12-25';
  page.innerHTML = `
    <header class="cx-hero"><div class="cx-eyebrow">MY CHRISTMAS, MY CHOICE</div><h1>비어 있는 시간에<br>새로운 수익을 더해요</h1><p class="cx-muted">가능한 시간과 조건을 등록하고 근무 제안을 받아보세요.</p></header>
    <form class="cx-stack" id="cx-availability">
      <section class="cx-card"><div class="cx-section-head"><h2 class="cx-section-label"><span class="cx-number">01</span>근무 가능한 시간</h2><span class="cx-chip cx-chip--red" id="cx-slot-count" aria-live="polite"></span></div>
        <div class="cx-date-tabs" role="tablist" aria-label="근무 날짜">${['24', '25'].map(day => `<button type="button" class="cx-date-tab" id="cx-tab-${day}" role="tab" aria-selected="${day === '25'}" aria-controls="cx-day-${day}" data-date="2026-12-${day}">12/${day} ${day === '24' ? '목 · 이브' : '금 · 크리스마스'}</button>`).join('')}</div>
        <p class="cx-muted cx-small">한 칸은 1시간이에요. 여러 시간을 선택할 수 있어요.</p>
        ${['24', '25'].map(day => `<div role="tabpanel" id="cx-day-${day}" aria-labelledby="cx-tab-${day}" ${day === '24' ? 'hidden' : ''}><div class="cx-hours">${Array.from({ length: 24 }, (_, hour) => { const value = `2026-12-${day}T${String(hour).padStart(2, '0')}`; return `<label class="cx-hour"><input type="checkbox" name="slots" value="${value}" aria-label="12월 ${day}일 ${hour}시부터 ${hour + 1}시까지" ${selected.has(value) ? 'checked' : ''}><span>${String(hour).padStart(2, '0')}:00</span></label>`; }).join('')}</div></div>`).join('')}
        <div class="cx-row"><button type="button" class="cx-text-btn" id="cx-evening">이 날짜 18–22시 선택</button><button type="button" class="cx-text-btn" id="cx-clear-day">이 날짜 선택 해제</button></div>
        <label class="cx-field"><span>최소 근무 시간</span><select name="minHours">${[1, 2, 3, 4, 6, 8].map(hours => `<option value="${hours}" ${(existing?.minHours || 2) === hours ? 'selected' : ''}>${hours}시간 이상</option>`).join('')}</select></label>
      </section>
      <section class="cx-card"><h2 class="cx-section-label"><span class="cx-number">02</span>활동 지역과 업무</h2>
        <div class="cx-grid2"><label class="cx-field"><span>희망 지역</span><input name="region" value="${esc(existing?.region || '서울 마포구')}" placeholder="예: 서울 마포구" required maxlength="60"></label><label class="cx-field"><span>이동 가능 거리</span><select name="radiusKm">${[1, 3, 5, 10, 20, 30].map(km => `<option value="${km}" ${(existing?.radiusKm || 5) === km ? 'selected' : ''}>${km}km 이내</option>`).join('')}</select></label></div>
        <fieldset><legend>업무 유형 · 여러 개 선택 가능</legend><div class="cx-grid2">${categories.map(category => `<label class="cx-choice"><input type="checkbox" name="categories" value="${category}" ${(existing?.categories || ['카페']).includes(category) ? 'checked' : ''}><span>${category}</span></label>`).join('')}</div></fieldset>
        <label class="cx-field"><span>관련 경력 (년)</span><input name="expYears" type="number" min="0" max="60" step="0.5" value="${esc(existing?.expYears ?? 0)}" required></label>
        <label class="cx-field"><span>경력 소개 <span class="cx-muted">선택</span></span><textarea name="experience" maxlength="500" placeholder="예: 개인 카페에서 1년간 음료 제조와 마감을 담당했어요.">${esc(existing?.experience || '')}</textarea></label>
        <label class="cx-field"><span>보유 자격 <span class="cx-muted">선택</span></span><input name="certs" maxlength="200" value="${esc((existing?.certs || []).join(', '))}" placeholder="예: 바리스타 2급, 보건증"><span class="cx-muted cx-small">여러 자격은 쉼표로 구분해 주세요.</span></label>
      </section>
      <section class="cx-card"><h2 class="cx-section-label"><span class="cx-number">03</span>희망 근무 조건</h2>
        <label class="cx-field"><span>최소 희망 시급 (원)</span><input name="minHourly" type="number" min="10320" max="10000000" step="1" value="${esc(Math.max(MIN_HOURLY, existing?.minHourly || 12000))}" inputmode="numeric" required aria-describedby="cx-wage-help"><span class="cx-muted cx-small" id="cx-wage-help">최저 시급 ${won(MIN_HOURLY)} 이상으로 입력해 주세요.</span></label>
        <fieldset><legend>근무 방식</legend><div class="cx-stack">${[['normal', '일반 근무', '정해진 시간에 매장에서 근무해요'], ['standby', '대기 근무', '호출에 대비해 약속한 시간 동안 대기해요'], ['both', '모두 가능', '일반 근무와 대기 제안을 모두 받아요']].map(([value, label, description]) => `<label class="cx-choice"><input type="radio" name="mode" value="${value}" ${(existing?.mode || 'normal') === value ? 'checked' : ''}><span class="cx-choice-body"><strong>${label}</strong><span class="cx-muted cx-small">${description}</span></span></label>`).join('')}</div></fieldset>
        <label class="cx-field"><span>긴급 호출 후 도착 가능 시간</span><select name="arriveMin">${[15, 30, 60, 90, 120].map(minutes => `<option value="${minutes}" ${(existing?.arriveMin || 30) === minutes ? 'selected' : ''}>${minutes}분 이내</option>`).join('')}</select></label>
      </section>
      <section class="cx-card cx-card--soft"><label class="cx-check-row"><input type="checkbox" name="public" ${existing?.public === false ? '' : 'checked'}><span><strong>내 근무 조건 공개하기</strong><br><span class="cx-muted cx-small">공개하면 사업주와 대타 요청자가 직접 제안을 보낼 수 있어요.</span></span></label></section>
      <p class="cx-error" role="alert" id="cx-form-error"></p>
      <button class="cx-btn" type="submit">근무 가능 시간 등록하기 <span aria-hidden="true">→</span></button>
    </form>`;

  const form = page.querySelector('form');
  const updateCount = () => { page.querySelector('#cx-slot-count').textContent = `${selected.size}시간 선택`; };
  const syncSlots = () => {
    form.querySelectorAll('[name=slots]').forEach(input => { input.checked = selected.has(input.value); });
    updateCount();
  };
  page.querySelectorAll('[data-date]').forEach(button => {
    button.onclick = () => {
      activeDate = button.dataset.date;
      page.querySelectorAll('[data-date]').forEach(tab => tab.setAttribute('aria-selected', String(tab === button)));
      ['24', '25'].forEach(day => { page.querySelector(`#cx-day-${day}`).hidden = !activeDate.endsWith(day); });
    };
  });
  form.querySelectorAll('[name=slots]').forEach(input => input.onchange = () => {
    if (input.checked) selected.add(input.value); else selected.delete(input.value);
    updateCount();
  });
  page.querySelector('#cx-evening').onclick = () => { [18, 19, 20, 21].forEach(hour => selected.add(`${activeDate}T${hour}`)); syncSlots(); };
  page.querySelector('#cx-clear-day').onclick = () => { [...selected].filter(slot => slot.startsWith(activeDate)).forEach(slot => selected.delete(slot)); syncSlots(); };
  updateCount();
  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    const minHours = Number(data.get('minHours'));
    const minHourly = Number(data.get('minHourly'));
    const region = data.get('region').trim();
    const chosenCategories = data.getAll('categories');
    let error = '';
    if (!selected.size) error = '근무 가능한 시간을 한 칸 이상 선택해 주세요.';
    else if (!slotRanges([...selected]).some(day => day.ranges.some(range => range.end - range.start >= minHours))) error = `최소 근무 시간에 맞게 ${minHours}시간 이상 연속으로 선택해 주세요.`;
    else if (!region) error = '희망 지역을 입력해 주세요.';
    else if (!chosenCategories.length) error = '업무 유형을 한 개 이상 선택해 주세요.';
    else if (!Number.isFinite(minHourly) || minHourly < MIN_HOURLY) error = `희망 시급은 ${won(MIN_HOURLY)} 이상이어야 해요.`;
    if (error) { page.querySelector('#cx-form-error').textContent = error; return; }
    const worker = {
      id: state.me.id, userId: state.me.id, name: state.me.name, region,
      radiusKm: Number(data.get('radiusKm')), categories: chosenCategories,
      expYears: Number(data.get('expYears')), experience: data.get('experience').trim(),
      certs: data.get('certs').split(',').map(cert => cert.trim()).filter(Boolean),
      slots: [...selected].sort(), minHours, minHourly, mode: data.get('mode'),
      arriveMin: Number(data.get('arriveMin')), trust: existing?.trust ?? 0,
      public: data.has('public')
    };
    form.querySelector('[type=submit]').disabled = true;
    store.set(next => {
      const index = next.workers.findIndex(item => item.id === worker.id);
      if (index < 0) next.workers.push(worker); else next.workers[index] = worker;
    });
    toast('근무 가능 시간이 등록됐어요.');
    nav('s14', { id: worker.id });
  };
}
