// S02 필터: 지역·시간·업종·보상·긴급 (Claude)
import { store, CATEGORIES } from '../store.js';
import { h, nav, toast } from '../ui.js';

export const title = '필터';

export default function render(root) {
  const st = store.get();
  const f = { ...(st.ui.filters || {}) };
  const regions = [...new Set(st.requests.map((r) => r.region).filter(Boolean))];

  const select = (key, options) =>
    h('select', { class: 'select', onchange: (e) => (f[key] = e.target.value) },
      options.map(([v, label]) => h('option', { value: v, selected: (f[key] || '') === v }, label)));
  const number = (key) => h('input', { class: 'input', type: 'number', min: 0, step: 5000, value: f[key] || '', placeholder: '0', oninput: (e) => (f[key] = Number(e.target.value) || 0) });
  const check = (key, label) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: !!f[key], onchange: (e) => (f[key] = e.target.checked) }), label);

  root.append(
    h('div', { class: 'card' },
      h('div', { class: 'field' }, h('span', { class: 'label' }, '지역'), select('region', [['', '전체'], ...regions.map((r) => [r, r])])),
      h('div', { class: 'field' }, h('span', { class: 'label' }, '시간대'), select('time', [['', '전체'], ['morning', '오전 (12시 전 시작)'], ['afternoon', '오후 (12~18시 시작)'], ['evening', '저녁·야간 (18시 이후)']])),
      h('div', { class: 'field' }, h('span', { class: 'label' }, '업종'), select('category', [['', '전체'], ...CATEGORIES.map((c) => [c, c])])),
      h('div', { class: 'grid-3' },
        h('div', { class: 'field' }, h('span', { class: 'label' }, '기본 급여 이상'), number('minBase')),
        h('div', { class: 'field' }, h('span', { class: 'label' }, '추가 보상 이상'), number('minExtra')),
        h('div', { class: 'field' }, h('span', { class: 'label' }, '총보상 이상'), number('minTotal')),
      ),
      h('div', { class: 'list' },
        check('urgentOnly', '긴급(급구)만'),
        check('negotiableOnly', '보상 협상 가능한 요청만'),
        check('noExpOnly', '경력 무관 요청만'),
      ),
    ),
    h('div', { class: 'bottom-cta btn-row' },
      h('button', { class: 'btn btn-ghost', onclick: () => { store.set((s) => { s.ui.filters = {}; }); toast('필터를 초기화했어요'); nav('s01'); } }, '초기화'),
      h('button', { class: 'btn btn-primary', onclick: () => { store.set((s) => { s.ui.filters = f; s.ui.homeTab = 'requests'; }); nav('s01'); } }, '적용하기'),
    ),
  );
}
