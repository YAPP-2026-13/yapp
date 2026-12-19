// S02 필터 (Claude) — 팀 피그마 프레임 34:206 (아래에서 올라오는 시트 모양)
// 지역 · 근무 시간 · 업종(여러 개) · 총보상 최소 · 추가 보상 있는 대타만 · 경력 · 긴급만 · 정렬. 버튼에 걸리는 건수를 바로 보여 준다.
import { store, dealStage } from '../store.js';
import { h, nav, toast } from '../ui.js';
import { filterRequests } from './s01.js';

export const title = '필터';

const TIMES = [['morning', '오전'], ['afternoon', '오후'], ['evening', '저녁'], ['', '종일']];
const CATS = ['카페', '음식점', '판매', '행사', '기타'];
const EXPS = [['', '무관'], ['6m', '6개월 이상'], ['1y', '1년 이상']];
const SORTS = [['total', '높은 총보상순'], ['hourly', '시급순'], ['deadline', '마감 임박순'], ['distance', '가까운순']];

export default function render(root) {
  const st = store.get();
  const f = { categories: [], ...(st.ui.filters || {}) };
  if (f.category && !f.categories.length) f.categories = [f.category];
  delete f.category;
  let sort = st.ui.sort || 'deadline';
  const open = st.requests.filter((r) => !['confirmed', 'working', 'done', 'settled', 'canceled', 'expired'].includes(dealStage(r, st)));

  const apply = h('button', { class: 'btn btn-primary btn-lg', style: 'flex:2' });
  const count = () => { apply.textContent = `대타 ${filterRequests(open, f).length}건 보기`; };
  const chips = (items, isOn, onPick) => {
    const box = h('div', { class: 'seg wrap' });
    const draw = () => {
      box.innerHTML = '';
      box.append(...items.map(([v, label]) => h('button', { type: 'button', class: `seg-btn${isOn(v) ? ' active' : ''}`, onclick: () => { onPick(v); draw(); count(); } }, label)));
    };
    draw();
    return box;
  };
  const toggle = (key, t, sub) => h('label', { class: 'toggle-row' },
    h('div', null, h('div', { class: 't-title' }, t), sub ? h('div', { class: 't-sub' }, sub) : null),
    h('input', { type: 'checkbox', class: 'toggle', checked: !!f[key], onchange: (e) => { f[key] = e.target.checked; count(); } }),
  );
  const sec = (label, ...els) => h('div', { class: 'field' }, h('span', { class: 'label' }, label), ...els);

  root.append(
    sec('지역', h('input', { class: 'input', value: f.region || '', placeholder: '성수동, 화양동 외 1곳 · 3km 이내', list: 'region-list', oninput: (e) => { f.region = e.target.value.trim(); count(); } }),
      h('datalist', { id: 'region-list' }, [...new Set(st.requests.map((r) => r.region).filter(Boolean))].map((r) => h('option', { value: r })))),
    sec('근무 시간 (12/25)',
      chips(TIMES, (v) => (f.time || '') === v, (v) => { f.time = v; }),
      h('div', { class: 'placeholder', style: 'min-height:44px' }, '시간 범위 슬라이더 12:00 – 20:00'),
    ),
    sec('업종', chips(CATS.map((c) => [c, c]), (v) => f.categories.includes(v), (v) => { f.categories = f.categories.includes(v) ? f.categories.filter((x) => x !== v) : [...f.categories, v]; })),
    sec('보상', h('div', { class: 'placeholder', style: 'min-height:44px' }, '기본 급여 범위 슬라이더 · 50,000 – 120,000원')),
    sec('총보상 최소', h('div', { class: 'input-wrap' },
      h('input', { class: 'input', type: 'number', min: 0, step: 1000, inputmode: 'numeric', value: f.minTotal || '', placeholder: '90,000', oninput: (e) => { f.minTotal = Math.max(0, Number(e.target.value) || 0); count(); } }),
      h('span', { class: 'unit' }, '원 이상'))),
    toggle('extraOnly', '추가 보상 있는 대타만'),
    sec('경력', chips(EXPS, (v) => (f.minExp || '') === v, (v) => { f.minExp = v; f.noExpOnly = v === ''; })),
    toggle('urgentOnly', '긴급 요청만 보기', '바로 근무 가능한 요청'),
    sec('정렬', chips(SORTS, (v) => sort === v, (v) => { sort = v; })),
    h('div', { class: 'cta-bar' },
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn btn-lg', style: 'flex:1', onclick: () => { store.set((s) => { s.ui.filters = {}; }); toast('필터를 초기화했어요'); nav('s01'); } }, '초기화'),
        apply,
      ),
    ),
  );
  // '무관'은 거르지 않는다 (경력 칸이 글이라 6개월·1년은 표시만)
  f.noExpOnly = false;
  apply.onclick = () => { store.set((s) => { s.ui.filters = { ...f, noExpOnly: false }; s.ui.sort = sort; s.ui.homeTab = 'requests'; }); nav('s01'); };
  count();
}
