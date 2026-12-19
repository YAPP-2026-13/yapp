// S04 대타 등록 · A01 경매 조건 설정 (Claude) — 팀 피그마 프레임 35:254 순서 그대로
// 최저임금(10,320원) 미만 기본 급여, 음수 추가 보상, 최대 < 최초 추가 보상, 확정 기한 < 경매 마감을 막는다.
import { store, MIN_WAGE, workHours, server } from '../store.js';
import { h, won, nav, toast, loadAi, fmtDate } from '../ui.js';

export const title = '대타 등록';

const CATS = ['카페', '음식점', '판매', '행사', '기타'];

// AI 한 줄 공고 결과를 다음 그리기에 채워 넣기 위한 임시값
let prefill = null;
let aiLine = '';

export default function render(root, params = new URLSearchParams()) {
  // ?from=<요청 id>: A07 유찰·만료에서 같은 조건으로 다시 올리기 (마감·확정 기한은 새로)
  const src = store.get().requests.find((x) => x.id === params.get('from'));
  const fromReq = src ? Object.fromEntries(['shop', 'address', 'category', 'date', 'start', 'end', 'breakMin', 'tasks', 'needExp', 'basePay', 'extraPay', 'negotiable', 'instantConfirm', 'notes'].filter((k) => src[k] != null).map((k) => [k, src[k]])) : {};
  if (src && src.maxExtra != null) fromReq.maxExtra = src.maxExtra;
  if (fromReq.category && !CATS.includes(fromReq.category)) fromReq.category = '기타';
  const d = {
    shop: '', address: '', category: '카페', date: '2026-12-25', start: '10:00', end: '18:00', breakMin: 60,
    tasks: '', needExp: '', basePay: 75000, extraPay: 20000, maxExtra: '', negotiable: true,
    deadline: '2026-12-24T22:00', confirmBy: '2026-12-25T08:00', instantConfirm: false, notes: '',
    ...fromReq,
    ...(prefill || {}),
  };
  const fromAi = !!prefill;
  prefill = null;

  const submit = h('button', { class: 'btn btn-primary btn-block btn-lg', onclick: onSubmit }, '경매 등록하기');
  const baseHint = h('div', { class: 'hint' });
  const extraHint = h('div', { class: 'hint' });
  const maxHint = h('div', { class: 'hint' }, '🔒 지원자에게 공개되지 않는 나만의 상한선이에요.');
  const confirmHint = h('div', { class: 'hint' }, '이때까지 사장님 승인과 최종 확정이 끝나지 않으면 거래가 만료돼요.');

  // 검사: 오류 문구를 각 칸 아래에 쓰고, 하나라도 있으면 등록 버튼을 막는다
  const check = () => {
    const hrs = workHours(d.start, d.end, d.breakMin);
    const minPay = Math.ceil(hrs * MIN_WAGE);
    const errs = {};
    if (!(d.basePay >= minPay)) errs.base = `기본 급여가 최저임금보다 낮아요. 실근무 ${hrs}시간 × ${won(MIN_WAGE)} = ${won(minPay)} 이상 입력하세요.`;
    if (!Number.isFinite(d.extraPay) || d.extraPay < 0) errs.extra = '추가 보상은 0원 이상이어야 해요.';
    if (d.maxExtra !== '' && Number(d.maxExtra) < d.extraPay) errs.max = '최대 추가 보상은 최초 추가 보상보다 같거나 커야 해요.';
    if (d.deadline && d.confirmBy && d.confirmBy < d.deadline) errs.confirm = '근무 확정 기한은 경매 마감 뒤여야 해요.';
    const put = (el, err, normal) => { el.textContent = err || normal; el.classList.toggle('error', !!err); };
    put(baseHint, errs.base, '사장님과 협의되지 않은 급여는 확정 정보로 표시되지 않아요.');
    put(extraHint, errs.extra, '');
    put(maxHint, errs.max, '🔒 지원자에게 공개되지 않는 나만의 상한선이에요.');
    put(confirmHint, errs.confirm, '이때까지 사장님 승인과 최종 확정이 끝나지 않으면 거래가 만료돼요.');
    submit.disabled = Object.keys(errs).length > 0;
    return errs;
  };

  const inp = (key, attrs = {}) =>
    h('input', {
      class: 'input', value: d[key], ...attrs,
      oninput: (e) => {
        const v = e.target.value;
        d[key] = attrs.type === 'number' ? (key === 'maxExtra' && v === '' ? '' : Number(v)) : v;
        check();
      },
    });
  const won$ = (key, ph) => h('div', { class: 'input-wrap' }, inp(key, { type: 'number', min: 0, step: 1000, inputmode: 'numeric', placeholder: ph }), h('span', { class: 'unit' }, '원'));
  const field = (label, ...els) => h('label', { class: 'field' }, h('span', { class: 'label' }, label), ...els);
  const toggleRow = (key, t, sub) => h('label', { class: 'toggle-row' },
    h('div', null, h('div', { class: 't-title' }, t), h('div', { class: 't-sub' }, sub)),
    h('input', { type: 'checkbox', class: 'toggle', checked: !!d[key], onchange: (e) => (d[key] = e.target.checked) }),
  );
  const catChips = h('div', { class: 'seg wrap' });
  const drawCats = () => {
    catChips.innerHTML = '';
    catChips.append(...CATS.map((c) => h('button', { type: 'button', class: `seg-btn${d.category === c ? ' active' : ''}`, onclick: () => { d.category = c; drawCats(); } }, c)));
  };
  drawCats();

  // AI 한 줄 작성 (ai.js가 없으면 비어 있음, 피그마 밖 보조 기능이라 작게)
  const aiDraftBox = h('div');
  loadAi().then((ai) => {
    if (!ai || !root.isConnected) return;
    const line = h('input', { class: 'input', value: aiLine, placeholder: '예: 24일 6시~10시 마포 카페 마감 대타', oninput: (e) => (aiLine = e.target.value) });
    const go = h('button', { type: 'button', class: 'btn', onclick: async () => {
      if (!aiLine.trim()) return toast('한 줄로 근무를 적어 주세요', 'error');
      go.disabled = true; go.textContent = '작성 중…';
      try {
        const r = await ai.draftPost(aiLine.trim());
        const keep = ['shop', 'address', 'category', 'date', 'start', 'end', 'breakMin', 'tasks', 'basePay', 'extraPay', 'notes'];
        prefill = Object.fromEntries(keep.filter((k) => r[k] !== undefined && r[k] !== '').map((k) => [k, ['breakMin', 'basePay', 'extraPay'].includes(k) ? Math.max(0, Number(r[k]) || 0) : r[k]]));
        if (prefill.category && !CATS.includes(prefill.category)) prefill.category = '기타';
        toast(`공고를 채웠어요 · ${r.source || 'AI'}`, 'success');
        root.innerHTML = '';
        render(root, params);
      } catch {
        toast('AI 작성에 실패했어요', 'error');
        go.disabled = false; go.textContent = '작성';
      }
    } }, '작성');
    aiDraftBox.append(h('div', { class: 'field' },
      h('span', { class: 'label' }, 'AI로 한 줄 작성 (선택)'),
      h('div', { class: 'row gap-sm' }, h('div', { class: 'grow' }, line), go),
      h('div', { class: 'hint' }, fromAi ? 'AI가 아래 칸을 채웠어요. 확인하고 고쳐 주세요 · AI 추천(시뮬레이션)' : '한 줄을 쓰면 아래 칸을 채워 줘요 · AI 추천(시뮬레이션)'),
    ));
  });

  root.append(
    h('div', { class: 'form-head' }, h('h2', null, '크리스마스 근무를 맡길 분을 찾아요'), h('p', null, src ? `${src.shop} 조건을 불러왔어요. 마감 시간을 새로 정해 다시 올려요.` : '등록하면 근무자들이 조건을 보고 보상을 제안해요.')),
    aiDraftBox,
    field('사업장명', inp('shop', { placeholder: '예) OO카페 성수점' })),
    field('위치', h('div', { class: 'input-wrap' }, inp('address', { placeholder: '주소 검색' }), h('span', { class: 'unit' }, '검색'))),
    h('div', { class: 'field' }, h('span', { class: 'label' }, '업종'), catChips),
    field('근무 일자', h('input', { class: 'input', value: `${fmtDate(d.date)} · 자동 지정`, readonly: true, tabindex: -1 })),
    h('div', { class: 'grid-2' },
      field('시작', inp('start', { type: 'time' })),
      field('종료', inp('end', { type: 'time' })),
    ),
    field('휴게시간', h('select', { class: 'select', onchange: (e) => { d.breakMin = Number(e.target.value); check(); } },
      [[0, '없음'], [30, '30분'], [60, '1시간'], [90, '1시간 30분']].map(([m, label]) => h('option', { value: m, selected: m === d.breakMin }, label)))),
    field('업무 내용', inp('tasks', { placeholder: '예) 음료 제조, 포스 계산, 마감 청소' })),
    field('필요 경험', inp('needExp', { placeholder: '예) 카페 6개월 이상' })),

    h('div', { class: 'form-head', style: 'margin-top:28px' },
      h('h2', null, '크리스마스 휴일에 얼마를 제안할까요?'),
      h('p', { class: 'small' }, '기본 급여는 사장님이, 추가 보상은 내가 부담해요. 지원자는 추가 보상만 다시 제안할 수 있어요.'),
    ),
    field('기본 급여 (사업주 지급)', won$('basePay', '75,000'), baseHint),
    field('최초 추가 보상 (내가 지급 · 필수)', won$('extraPay', '20,000'), extraHint),
    field('최대 추가 보상 (선택 · 비공개)', won$('maxExtra', '35,000'), maxHint),
    toggleRow('negotiable', '보상 협상 허용', '지원자가 금액을 역제안할 수 있어요'),
    field('경매 마감 시간', inp('deadline', { type: 'datetime-local' }), h('div', { class: 'hint' }, '마감 후엔 새 지원과 보상 변경이 멈춰요. 받은 제안 중에선 계속 고를 수 있어요.')),
    field('근무 확정 기한', inp('confirmBy', { type: 'datetime-local' }), confirmHint),
    toggleRow('instantConfirm', '즉시 확정 허용 (선택)', '사장님 승인과 양측 동의가 끝나면 마감 전에 경매를 끝내요'),
    field('기타 (선택)', inp('notes', { placeholder: '복장, 준비물, 유의사항' })),
    h('div', { class: 'cta-bar' }, submit),
  );
  check();

  function onSubmit() {
    const missing = [['shop', '사업장명'], ['address', '위치'], ['tasks', '업무 내용'], ['start', '시작 시간'], ['end', '종료 시간'], ['deadline', '경매 마감 시간']].find(([k]) => !String(d[k]).trim());
    if (missing) return toast(`${missing[1]}을 입력하세요`, 'error');
    const errs = Object.values(check());
    if (errs.length) return toast(errs[0], 'error');
    const id = store.uid('r');
    const region = d.address.split(' ').find((w) => /[구군시동]$/.test(w) && !/^서울/.test(w)) || '';
    const body = {
      shop: d.shop.trim(), address: d.address.trim(), region, distanceKm: 1.0, category: d.category,
      date: d.date, start: d.start, end: d.end, breakMin: d.breakMin, tasks: d.tasks.trim(), needExp: d.needExp.trim() || '무관',
      basePay: d.basePay, extraPay: d.extraPay, maxExtra: d.maxExtra === '' ? null : Number(d.maxExtra), negotiable: d.negotiable,
      deadline: d.deadline, confirmBy: d.confirmBy, instantConfirm: d.instantConfirm, notes: d.notes.trim(),
    };
    if (server.on) {
      // 서버 모드: 서버가 id·승인 링크 토큰·상태를 정한다
      submit.disabled = true;
      server.run((a) => a.requests.create(body), (m) => { submit.disabled = false; toast(m, 'error'); }).then((r) => {
        if (!r) return;
        toast('경매를 등록했어요. 지원자를 기다려요!', 'success');
        nav('s07', { id: r.id });
      });
      return;
    }
    store.set((s) => {
      s.requests.unshift({
        id, shop: d.shop.trim(), address: d.address.trim(), region, distanceKm: 1.0, category: d.category,
        date: d.date, start: d.start, end: d.end, breakMin: d.breakMin, tasks: d.tasks.trim(), needExp: d.needExp.trim() || '무관',
        basePay: d.basePay, extraPay: d.extraPay, maxExtra: d.maxExtra === '' ? null : Number(d.maxExtra), negotiable: d.negotiable,
        deadline: d.deadline, confirmBy: d.confirmBy, instantConfirm: d.instantConfirm, notes: d.notes.trim(),
        status: 'recruiting', ownerToken: `own-${id}`, requesterId: s.me.id, requesterName: s.me.name, createdAt: localNow(),
      });
    });
    toast('경매를 등록했어요. 지원자를 기다려요!', 'success');
    nav('s07', { id });
  }
}

function localNow() {
  const t = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}T${p(t.getHours())}:${p(t.getMinutes())}`;
}
