// S04 대타 등록: 근무 정보 작성, 최저임금(10,320원) 미만 막기 (Claude)
import { store, MIN_WAGE, CATEGORIES, workHours } from '../store.js';
import { h, won, nav, toast, loadAi, fmtDate } from '../ui.js';

export const title = '대타 등록';

// AI 한 줄 공고 결과를 다음 그리기에 채워 넣기 위한 임시값
let prefill = null;
let aiLine = '';

export default function render(root) {
  const d = {
    shop: '', address: '', category: '카페', date: '2026-12-25', start: '18:00', end: '22:00', breakMin: 30,
    tasks: '', needExp: '', basePay: 75000, extraPay: 20000, negotiable: true, deadline: '2026-12-24T18:00', notes: '',
    ...(prefill || {}),
  };
  const fromAi = !!prefill;
  prefill = null;

  const submit = h('button', { class: 'btn btn-primary btn-block', onclick: onSubmit }, '대타 요청 올리기');
  const calc = h('div', { class: 'card', style: 'background:var(--surface)' });
  const updateCalc = () => {
    const hrs = workHours(d.start, d.end, d.breakMin);
    const minPay = Math.ceil(hrs * MIN_WAGE);
    const hourly = hrs ? Math.round(d.basePay / hrs) : 0;
    const bad = d.basePay < minPay;
    calc.innerHTML = '';
    calc.append(
      h('div', { class: 'row between small' }, h('span', { class: 'muted' }, `실근무 ${hrs}시간 · 시급`), h('b', { class: bad ? 'red' : 'green' }, won(hourly))),
      h('div', { class: 'row between small' }, h('span', { class: 'muted' }, `최저 기본 급여 (${won(MIN_WAGE)} × ${hrs}h)`), h('span', null, won(minPay))),
      h('div', { class: 'row between mt-sm' }, h('span', { class: 'muted' }, '총보상 (기본 + 추가)'), h('span', { class: 'num num-lg' }, won(d.basePay + d.extraPay))),
      bad ? h('div', { class: 'hint error mt-sm' }, `기본 급여가 최저임금보다 낮아요. ${won(minPay)} 이상 입력하세요.`) : null,
    );
    submit.disabled = bad;
  };

  const inp = (key, attrs = {}) =>
    h('input', {
      class: 'input', value: d[key], ...attrs,
      oninput: (e) => { d[key] = attrs.type === 'number' ? Number(e.target.value) || 0 : e.target.value; updateCalc(); },
    });
  const field = (label, el, req = true) => h('label', { class: 'field' }, h('span', { class: 'label' }, label, req ? h('span', { class: 'req' }, '*') : null), el);

  // ✨ AI 자리 (ai.js가 없으면 비어 있음)
  const aiDraftBox = h('div');
  const aiExtraBox = h('div');
  const extraInput = inp('extraPay', { type: 'number', min: 0, step: 5000 });
  loadAi().then((ai) => {
    if (!ai || !root.isConnected) return;
    const line = h('input', { class: 'input', value: aiLine, placeholder: '예: 24일 6시~10시 마포 카페 마감 대타 시급 12000', oninput: (e) => (aiLine = e.target.value) });
    const go = h('button', { class: 'btn btn-sm btn-primary', onclick: async () => {
      if (!aiLine.trim()) return toast('한 줄로 근무를 적어 주세요', 'error');
      go.disabled = true; go.textContent = '작성 중…';
      try {
        const r = await ai.draftPost(aiLine.trim());
        const keep = ['shop', 'address', 'category', 'date', 'start', 'end', 'breakMin', 'tasks', 'basePay', 'extraPay', 'notes'];
        prefill = Object.fromEntries(keep.filter((k) => r[k] !== undefined && r[k] !== '').map((k) => [k, ['breakMin', 'basePay', 'extraPay'].includes(k) ? Number(r[k]) || 0 : r[k]]));
        toast(`✨ 공고를 채웠어요 · ${r.source || 'AI'}`, 'success');
        root.innerHTML = '';
        render(root);
      } catch (e) {
        toast('AI 작성에 실패했어요', 'error');
        go.disabled = false; go.textContent = '작성';
      }
    } }, '작성');
    aiDraftBox.append(h('div', { class: 'card card-accent' },
      h('div', { class: 'label' }, '✨ AI로 한 줄 공고 작성'),
      h('div', { class: 'row gap mt-sm' }, line, go),
      h('div', { class: 'tiny faint mt-sm' }, fromAi ? '✓ AI가 아래 칸을 채웠어요. 확인하고 고쳐 주세요 · AI 추천(시뮬레이션)' : '한 줄을 쓰면 아래 칸을 채워 줘요 · AI 추천(시뮬레이션)'),
    ));
    const sug = h('button', { class: 'btn btn-sm btn-demo', onclick: async () => {
      sug.disabled = true; sug.textContent = '계산 중…';
      try {
        const r = await ai.suggestExtra({ ...d, task: d.tasks });
        aiExtraBox.innerHTML = '';
        aiExtraBox.append(h('div', { class: 'card', style: 'background:var(--surface)' },
          h('div', { class: 'row between' }, h('span', null, '적정 추가 보상 ', h('b', { class: 'num' }, won(r.amount))), h('span', { class: 'pill pill-up' }, `채워질 확률 ${r.fillChance}%`)),
          h('div', { class: 'small muted' }, `범위 ${won(r.low)} ~ ${won(r.high)} · ${r.reason}`),
          h('div', { class: 'row between mt-sm' }, h('span', { class: 'tiny faint' }, r.source), h('button', { class: 'btn btn-sm', onclick: () => { d.extraPay = r.amount; extraInput.value = r.amount; updateCalc(); toast(`추가 보상 ${won(r.amount)} 적용`); } }, '이 금액 쓰기')),
        ));
      } finally {
        sug.disabled = false; sug.textContent = '✨ 적정 추가 보상 추천';
      }
    } }, '✨ 적정 추가 보상 추천');
    aiExtraBox.append(sug);
  });

  root.append(
    h('div', { class: 'section-head' }, h('h2', null, '크리스마스 근무, 대신해 줄 사람 구하기'), h('p', { class: 'muted small' }, `근무 일자: ${fmtDate(d.date)} (자동 입력)`)),
    aiDraftBox,
    h('div', { class: 'card' },
      field('사업장명', inp('shop', { placeholder: '예: 크리스마스 로스터리 카페' })),
      field('주소', inp('address', { placeholder: '예: 서울 마포구 합정동 123-4' })),
      field('업종', h('select', { class: 'select', onchange: (e) => (d.category = e.target.value) }, CATEGORIES.map((c) => h('option', { value: c, selected: c === d.category }, c)))),
      h('div', { class: 'grid-3' },
        field('시작', inp('start', { type: 'time' })),
        field('종료', inp('end', { type: 'time' })),
        field('휴게(분)', h('select', { class: 'select', onchange: (e) => { d.breakMin = Number(e.target.value); updateCalc(); } }, [0, 30, 60, 90].map((m) => h('option', { value: m, selected: m === d.breakMin }, `${m}분`)))),
      ),
      field('업무 내용', h('textarea', { class: 'textarea', placeholder: '예: 음료 제조, 포스 결제, 마감 청소', oninput: (e) => (d.tasks = e.target.value) }, d.tasks)),
      field('필요 경험', inp('needExp', { placeholder: '예: 카페 경력 3개월 이상 / 무관' })),
    ),
    h('div', { class: 'card' },
      h('div', { class: 'grid-2' },
        field('기본 급여 (사업주 지급)', inp('basePay', { type: 'number', min: 0, step: 1000 })),
        field('추가 보상 (내가 지급)', extraInput, false),
      ),
      aiExtraBox,
      h('div', { class: 'field' },
        h('span', { class: 'label' }, '보상 협상', h('span', { class: 'req' }, '*')),
        h('div', { class: 'btn-row' },
          [[true, '제안 받기'], [false, '조건 고정']].map(([v, label]) =>
            h('label', { class: 'check card', style: 'flex:1;padding:10px;margin:0' }, h('input', { type: 'radio', name: 'neg', checked: d.negotiable === v, onchange: () => (d.negotiable = v) }), label)),
        ),
      ),
      field('모집 마감', inp('deadline', { type: 'datetime-local' })),
      field('기타 (복장·준비물·유의사항)', inp('notes', { placeholder: '예: 검정 상의, 앞치마 제공' }), false),
    ),
    calc,
    h('div', { class: 'bottom-cta' }, submit),
  );
  updateCalc();

  function onSubmit() {
    const missing = [['shop', '사업장명'], ['address', '주소'], ['tasks', '업무 내용'], ['start', '시작 시간'], ['end', '종료 시간'], ['deadline', '모집 마감']].find(([k]) => !String(d[k]).trim());
    if (missing) return toast(`${missing[1]}을(를) 입력하세요`, 'error');
    const hrs = workHours(d.start, d.end, d.breakMin);
    if (d.basePay < Math.ceil(hrs * MIN_WAGE)) return toast(`기본 급여가 최저임금(시급 ${won(MIN_WAGE)})보다 낮아요`, 'error');
    const id = store.uid('r');
    const region = d.address.split(' ').find((w) => /[구군시]$/.test(w) && !/^서울/.test(w)) || '';
    store.set((s) => {
      s.requests.unshift({
        id, shop: d.shop.trim(), address: d.address.trim(), region, distanceKm: 1.0, category: d.category,
        date: d.date, start: d.start, end: d.end, breakMin: d.breakMin, tasks: d.tasks.trim(), needExp: d.needExp.trim() || '무관',
        basePay: d.basePay, extraPay: d.extraPay, negotiable: d.negotiable, deadline: d.deadline, notes: d.notes.trim(),
        status: 'recruiting', ownerToken: `own-${id}`, requesterId: s.me.id, requesterName: s.me.name, createdAt: new Date().toISOString().slice(0, 16),
      });
    });
    toast('대타 요청을 올렸어요. 지원자를 기다려요!', 'success');
    nav('s07', { id });
  }
}
