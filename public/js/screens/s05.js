import { store, nowIso } from '../store.js';
import { won, nav, toast } from '../ui.js';

// S05 근무 가능 시간 등록 — 피그마 와이어프레임 v0.2 (노드 35:353). 아래 도우미는 S06 S10 S14 S15도 쓴다.
export const title = '근무 가능 시간 등록';
export const MIN_HOURLY = 10320;
export const MAIN_DATE = '2026-12-25';
export const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
export const uid = prefix => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
export const maskName = name => `${[...String(name || '근무자')][0]}○○`;
export const hh = hour => `${String(hour).padStart(2, '0')}:00`;
export function dayLabel(date) {
  const d = new Date(`${date}T00:00`);
  return Number.isNaN(d.getTime()) ? String(date || '') : `${d.getMonth() + 1}/${d.getDate()} (${'일월화수목금토'[d.getDay()]})`;
}
// store.set 안에서 알림 추가 (store.notify와 같은 꼴: 최신이 앞, 현지 시각)
export function notify(state, to, text) {
  state.notifications.unshift({ id: store.uid('n'), to, text, at: nowIso(), read: false });
}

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

// '10:00 – 18:00' 꼴 (여러 구간은 쉼표). 없으면 ''.
export function rangesText(slots, date = MAIN_DATE) {
  const day = slotRanges(slots).find(item => item.date === date);
  return day ? day.ranges.map(range => `${hh(range.start)} – ${hh(range.end)}`).join(', ') : '';
}

export function slotsHtml(slots) {
  const days = slotRanges(slots);
  return days.length ? days.map(day => `<p class="cx-num">${esc(dayLabel(day.date))} ${day.ranges.map(range => `${hh(range.start)} – ${hh(range.end)}`).join(', ')}</p>`).join('') : '<p class="cx-sub">등록된 가능 시간이 없어요.</p>';
}

export function emptyState(page, message, back = 's01') {
  page.innerHTML = `<section class="cx-result"><h1>${esc(message)}</h1><p class="cx-sub">목록에서 다시 선택해 주세요.</p><button class="cx-btn" type="button">목록으로 돌아가기</button></section>`;
  page.querySelector('button').onclick = () => nav(back);
}

const chip = (type, name, value, label, checked) => `<label class="cx-chip"><input type="${type}" name="${name}" value="${esc(value)}" ${checked ? 'checked' : ''}><span>${esc(label)}</span></label>`;
const section = (label, body) => `<section class="cx-section"><h2 class="cx-label">${label}</h2>${body}</section>`;

export default function render(root) {
  const page = setup(root);
  const state = store.get();
  const existing = currentWorker(state);
  // S06 지원 때 자동으로 생긴 기록(draft)이나 시간이 없는 기록은 처음 등록처럼 기본값으로 시작한다 (QA #13).
  const fresh = !existing || existing.draft || !(existing.slots || []).length;
  const selected = new Set(fresh ? [18, 19, 20, 21].map(hour => `${MAIN_DATE}T${hour}`) : existing.slots);
  const pick = (value, options, fallback) => options.includes(value) ? value : fallback;
  const minHours = existing?.minHours === 0 ? 0 : [4, 2, 1].find(hours => (Number(existing?.minHours) || 2) >= hours) || 1;
  const radius = [10, 5, 3, 1].find(km => (Number(existing?.radiusKm) || 3) >= km) || 1;
  const baseCategories = ['카페', '음식점', '판매', '행사', '기타'];
  const myCategories = fresh && !existing?.categories?.length ? ['카페'] : (existing?.categories || []);
  const categories = [...baseCategories, ...myCategories.filter(category => !baseCategories.includes(category))];
  const regions = String(existing?.region || '').split(/\s*·\s*/).filter(Boolean);
  const payType = existing?.payType === 'total' ? 'total' : 'hourly';
  const minPay = fresh ? '' : payType === 'total' ? existing?.minTotal : existing?.minHourly;
  const arrive = pick(Number(existing?.arriveMin ?? 30), [15, 30, 60, 0], 30);
  const isPublic = fresh ? true : existing.public !== false;

  page.innerHTML = `
    <header class="cx-head"><h1>크리스마스에 일할 수 있는 시간을 알려주세요</h1><p class="cx-sub">조건에 맞는 대타를 먼저 보여주고, 사장님·알바생의 직접 제안도 받을 수 있어요.</p></header>
    <form class="cx-form" id="cx-availability" novalidate>
      ${section('근무 가능 시간 (12/25 · 여러 개 선택)', `<div class="cx-hours">${Array.from({ length: 18 }, (_, index) => { const hour = index + 6; const value = `${MAIN_DATE}T${String(hour).padStart(2, '0')}`; return `<label class="cx-hour"><input type="checkbox" name="slots" value="${value}" aria-label="12월 25일 ${hour}시부터 ${hour + 1}시까지" ${selected.has(value) ? 'checked' : ''}><span>${hour}시</span></label>`; }).join('')}</div><p class="cx-note cx-num" id="cx-slot-summary" aria-live="polite"></p>`)}
      ${section('최소 근무 시간', `<div class="cx-chips">${[[1, '1시간'], [2, '2시간'], [4, '4시간'], [0, '상관없음']].map(([value, label]) => chip('radio', 'minHours', value, label, value === minHours)).join('')}</div>`)}
      ${section('활동 지역', `<div class="cx-input"><input name="regionInput" placeholder="성수동 · 건대입구" maxlength="30" aria-label="활동 지역"><button type="button" class="cx-input-btn" id="cx-region-add">추가</button></div><div class="cx-chips" id="cx-regions"></div>`)}
      ${section('이동 거리', `<div class="cx-chips">${[1, 3, 5, 10].map(km => chip('radio', 'radiusKm', km, `${km}km`, km === radius)).join('')}</div>`)}
      ${section('업무 유형', `<div class="cx-chips">${categories.map(category => chip('checkbox', 'categories', category, category, myCategories.includes(category))).join('')}</div>`)}
      ${section('업무 경험', `<div class="cx-input"><input name="experience" maxlength="200" placeholder="예) 카페 바리스타 2년, 보건증 있음" value="${esc(existing?.experience || '')}" aria-label="업무 경험"></div>`)}
      ${section('희망 보상 (최소 수락 금액)', `<div class="cx-chips">${chip('radio', 'payType', 'hourly', '시급', payType === 'hourly')}${chip('radio', 'payType', 'total', '총보상', payType === 'total')}</div><div class="cx-input"><input name="minPay" type="number" inputmode="numeric" min="${MIN_HOURLY}" max="10000000" step="1" placeholder="13,000" value="${esc(minPay || '')}" aria-label="희망 보상" aria-describedby="cx-pay-help"><span class="cx-input-suffix">원 이상</span></div><p class="cx-note" id="cx-pay-help">최저 시급 ${won(MIN_HOURLY)} 이상으로 입력해 주세요.</p>`)}
      ${section('근무 방식', `<div class="cx-chips">${[['normal', '일반'], ['standby', '대기'], ['both', '모두 가능']].map(([value, label]) => chip('radio', 'mode', value, label, (existing?.mode || 'normal') === value)).join('')}</div>`)}
      ${section('긴급 대응 (호출 후 도착)', `<div class="cx-chips">${[[15, '15분'], [30, '30분'], [60, '1시간'], [0, '어려움']].map(([value, label]) => chip('radio', 'arriveMin', value, label, value === arrive)).join('')}</div>`)}
      <label class="cx-toggle-row"><span class="cx-section" style="gap:2px"><span class="cx-label">프로필 공개</span><span class="cx-note">기존 알바생·사장님이 직접 근무를 제안할 수 있어요</span></span><input type="checkbox" class="cx-switch" name="public" role="switch" ${isPublic ? 'checked' : ''}></label>
      <p class="cx-error" role="alert" id="cx-form-error"></p>
      <div class="cx-bottom"><button class="cx-btn" type="submit">등록하기</button></div>
    </form>`;

  const form = page.querySelector('form');
  const regionList = [...regions];
  const drawRegions = () => {
    page.querySelector('#cx-regions').innerHTML = regionList.map((region, index) => `<button type="button" class="cx-chip" aria-pressed="true" data-region="${index}" aria-label="${esc(region)} 지우기">${esc(region)} ×</button>`).join('');
    page.querySelectorAll('[data-region]').forEach(button => { button.onclick = () => { regionList.splice(Number(button.dataset.region), 1); drawRegions(); }; });
  };
  const addRegion = () => {
    const input = form.elements.regionInput;
    const value = input.value.trim();
    if (value && !regionList.includes(value)) regionList.push(value);
    input.value = '';
    drawRegions();
  };
  page.querySelector('#cx-region-add').onclick = addRegion;
  form.elements.regionInput.onkeydown = event => { if (event.key === 'Enter') { event.preventDefault(); addRegion(); } };
  drawRegions();

  const summary = () => {
    const text = rangesText([...selected]);
    const hours = [...selected].filter(slot => slot.startsWith(MAIN_DATE)).length;
    page.querySelector('#cx-slot-summary').textContent = text ? `선택: ${text} (${hours}시간)` : '선택한 시간이 없어요.';
  };
  form.querySelectorAll('[name=slots]').forEach(input => input.onchange = () => {
    if (input.checked) selected.add(input.value); else selected.delete(input.value);
    summary();
  });
  summary();

  form.onsubmit = event => {
    event.preventDefault();
    const data = new FormData(form);
    if (form.elements.regionInput.value.trim()) addRegion();
    const minHoursValue = Number(data.get('minHours'));
    const type = data.get('payType');
    const pay = Number(data.get('minPay'));
    const chosenCategories = data.getAll('categories');
    let error = '';
    if (!selected.size) error = '근무 가능한 시간을 한 칸 이상 선택해 주세요.';
    else if (minHoursValue && !slotRanges([...selected]).some(day => day.ranges.some(range => range.end - range.start >= minHoursValue))) error = `최소 근무 시간에 맞게 ${minHoursValue}시간 이상 이어서 선택해 주세요.`;
    else if (!regionList.length) error = '활동 지역을 입력하고 추가를 눌러 주세요.';
    else if (!chosenCategories.length) error = '업무 유형을 한 개 이상 선택해 주세요.';
    else if (!Number.isFinite(pay) || pay < MIN_HOURLY) error = `희망 보상은 ${won(MIN_HOURLY)} 이상이어야 해요.`;
    if (error) { page.querySelector('#cx-form-error').textContent = error; return; }
    const experience = data.get('experience').trim();
    const years = Number(experience.match(/(\d+(?:\.\d+)?)\s*년/)?.[1] || 0) + Number(experience.match(/(\d+)\s*개월/)?.[1] || 0) / 12;
    const worker = {
      ...(existing || {}),
      id: existing?.id || state.me.id, userId: state.me.id, name: existing?.name || state.me.name,
      region: regionList.join(' · '), radiusKm: Number(data.get('radiusKm')), categories: chosenCategories,
      experience, expYears: years ? Math.round(years * 10) / 10 : (existing?.expYears ?? 0), certs: existing?.certs || [],
      slots: [...selected].sort(), minHours: minHoursValue, payType: type,
      minHourly: type === 'hourly' ? pay : Math.max(MIN_HOURLY, Number(existing?.minHourly) || MIN_HOURLY),
      minTotal: type === 'total' ? pay : undefined,
      mode: data.get('mode'), arriveMin: Number(data.get('arriveMin')), trust: existing?.trust ?? 0,
      public: form.elements.public.checked
    };
    delete worker.draft;
    form.querySelector('[type=submit]').disabled = true;
    store.set(next => {
      const index = next.workers.findIndex(item => item.id === worker.id);
      if (index < 0) next.workers.push(worker); else next.workers[index] = worker;
    });
    toast('근무 가능 시간이 등록됐어요.');
    nav('s14', { id: worker.id });
  };
}
