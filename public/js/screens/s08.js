// S08 지원자 상세 · A05 보상 협상(요청자) (Claude) — 팀 피그마 프레임 36:462
// 역제안은 0원 이상 · 1,000원 단위만 (QA #3). 금액은 store.extraOf 하나 (QA #4):
//   수락하기 = 근무자의 지금 제안에 합의(agreedExtra), 역제안 보내기 = 근무자 응답 대기(counterExtra, 금액엔 아직 안 들어감).
import { store, totalOf, workerOf, extraOf, negotiationOf, acceptCounter, nowIso, server } from '../store.js';
import { h, won, nav, toast, fmtDateTime, avatar, maskName } from '../ui.js';
import { approvalChip } from './s07.js';

export const title = '지원자 상세';

const KIND_TITLE = { initial: '최초 추가 보상', offer: '새로운 보상 제안', counter: '역제안', accept: '제안 수락' };

export default function render(root, params) {
  const st = store.get();
  const a = st.applications.find((x) => x.id === params.get('id'));
  const r = a && st.requests.find((x) => x.id === a.requestId);
  if (!a || !r) {
    root.append(h('div', { class: 'empty' }, '지원 정보를 찾을 수 없어요.'));
    return;
  }
  const w = workerOf(a.workerId, st);
  const nm = maskName(w.name); // 피그마: 이름 일부만 (김○○)
  const owner = store.role === 'owner'; // 사업주에게는 추가 보상 금액을 보이지 않는다 (피그마 S09·S10)
  const amt = (v) => (owner ? '비공개' : `+${won(v)}`);
  const hist = negotiationOf(a, st);
  const extra = extraOf(a);
  const agreed = a.agreedExtra != null;
  const waiting = a.counterExtra != null;
  const locked = a.selected || a.declined || ['canceled', 'expired'].includes(r.status);
  let counter = '';
  let reason = '';

  // 가능 시간: 슬롯 첫 시각 ~ 마지막 시각 + 1시간
  const slots = [...(w.slots || [])].sort();
  const slotText = slots.length
    ? `${Number(slots[0].slice(5, 7))}/${Number(slots[0].slice(8, 10))} ${slots[0].slice(11, 13)}:00 – ${String((Number(slots[slots.length - 1].slice(11, 13)) + 1) % 24).padStart(2, '0')}:00`
    : '-';

  root.append(
    h('div', { class: 'row gap', style: 'align-items:flex-start' },
      avatar('lg'),
      h('div', { class: 'grow' },
        h('div', { style: 'font-size:19px;font-weight:600;letter-spacing:-0.04em' }, nm),
        h('div', { class: 'small muted' }, `신뢰도 ${w.trust || '-'} · 완료 거래 ${w.doneCount ?? Math.max(1, Math.round((w.expYears || 0) * 5))}건 · 취소 ${w.cancelCount ?? 0}건`),
        h('div', { class: 'chips mt-sm' },
          h('span', { class: 'chip' }, '본인 인증'),
          (w.certs || []).length ? h('span', { class: 'chip' }, w.certs.some((c) => /위생|보건/.test(c)) ? '보건증' : '자격 인증') : null,
          approvalChip(a.ownerApproved),
        ),
      ),
    ),
    h('div', { class: 'section-title' }, '경력 · 자격'),
    h('dl', { class: 'kv' },
      h('dt', null, (w.categories || [])[0] || '경력'), h('dd', null, `${w.expYears || 0}년${w.intro ? ` · ${w.intro}` : ''}`),
      h('dt', null, '자격'), h('dd', null, (w.certs || []).join(', ') || '없음'),
      h('dt', null, '가능 업무'), h('dd', null, (w.categories || []).join(', ') || '-'),
      h('dt', null, '가능 시간'), h('dd', null, slotText),
    ),
    h('div', { class: 'section-title' }, '추가 보상 협상 내역'),
    h('div', null, hist.map((x, i) => {
      const mine = x.by === 'requester';
      const last = i === hist.length - 1;
      const state = x.kind === 'accept' ? '합의' : last && !agreed ? '응답 대기' : '만료';
      return h('div', { class: `offer${mine ? ' mine' : ''}` },
        h('div', { class: 'o-head' }, h('span', null, `${mine ? (owner ? '요청자' : '나') : nm} · ${fmtDateTime(x.at) || '-'}`), h('span', { class: 'chip chip-line', style: 'min-height:22px;font-size:12px' }, state)),
        h('div', { class: 'o-title' }, KIND_TITLE[x.kind] || '제안'),
        h('div', { class: 'o-amt' }, amt(x.amount)),
        x.reason ? h('div', { class: 'o-msg' }, x.reason) : null,
      );
    })),
    h('p', { class: 'small muted', style: 'margin:12px 0 20px' }, '협상 내역은 양측 모두 볼 수 있어요. 새 제안이 오면 이전 제안은 만료돼요.'),
  );

  // 회색 상자: 수락 시 총보상 + 새 금액 제안
  const err = h('div', { class: 'hint' }, `1,000원 단위 · 경매 마감(${fmtDateTime(r.deadline)}) 전까지 유효해요`);
  const box = h('div', { class: 'info-box' },
    h('div', { class: 'strong' }, owner ? `기본 급여 ${won(r.basePay)} · 추가 보상은 요청자와 근무자만 봐요` : agreed ? `${nm}님과 합의했어요 · 총보상 ${won(totalOf(r, extra))}` : `${nm}님 제안을 수락하면 · 총보상 ${won(totalOf(r, extra))}`),
    owner ? null : h('div', { class: 'small muted mt-sm' }, `기본 급여 ${won(r.basePay).replace('원', '')} (사업주) + 추가 보상 ${won(extra).replace('원', '')} (나)`),
  );
  if (r.negotiable && !locked && !agreed && !owner) {
    box.append(
      h('div', { class: 'label', style: 'margin-top:16px' }, '새로운 금액으로 제안하기'),
      h('div', { class: 'input-wrap mt-sm' },
        h('input', { class: 'input', type: 'number', min: 0, step: 1000, inputmode: 'numeric', placeholder: `+${Math.max(0, extra - 2000).toLocaleString('ko-KR')}`, oninput: (e) => (counter = e.target.value) }),
        h('span', { class: 'unit' }, '원'),
      ),
      h('div', { class: 'mt-sm' }, err),
      h('div', { class: 'label', style: 'margin-top:16px' }, '제안 사유 (선택)'),
      h('input', { class: 'input mt-sm', placeholder: '예) 오픈 준비까지 해주시면 좋겠어요.', oninput: (e) => (reason = e.target.value) }),
    );
  }
  root.append(box);

  const sendCounter = () => {
    const v = Number(counter);
    const bad = counter === '' ? '새 금액을 입력하세요.'
      : !Number.isInteger(v) || v < 0 ? '추가 보상은 0원 이상이어야 해요.'
      : v % 1000 ? '1,000원 단위로 입력하세요.'
      : v === extra ? '지금 제안과 같은 금액이에요.' : '';
    if (bad) { err.textContent = bad; err.classList.add('error'); return toast(bad, 'error'); }
    if (server.on) {
      server.run((api) => api.applications.counter(a.id, v, reason.trim()), (m) => toast(m, 'error'))
        .then((ok) => ok && toast('역제안을 보냈어요. 근무자 응답을 기다려요'));
      return;
    }
    store.set((s) => {
      const x = s.applications.find((y) => y.id === a.id);
      x.history = negotiationOf(x, s);
      x.history.push({ by: 'requester', kind: 'counter', amount: v, reason: reason.trim(), at: nowIso() });
      x.counterExtra = v;
      x.counterMessage = reason.trim();
      x.counterAt = nowIso();
      store.notify(a.workerId, `새로운 보상 제안이 도착했어요. (${r.shop} 추가 ${won(v)})`, s);
    });
    toast('역제안을 보냈어요. 근무자 응답을 기다려요');
  };
  const accept = () => {
    if (server.on) {
      server.run((api) => api.applications.accept(a.id), (m) => toast(m, 'error')).then((ok) => ok && toast('추가 보상에 합의했어요', 'success'));
      return;
    }
    store.set((s) => {
      const x = s.applications.find((y) => y.id === a.id);
      x.history = negotiationOf(x, s);
      x.history.push({ by: 'requester', kind: 'accept', amount: extraOf(x), at: nowIso() });
      x.agreedExtra = extraOf(x);
      x.counterExtra = null;
      store.notify(a.workerId, `요청자가 추가 보상 ${won(x.agreedExtra)}에 합의했어요. (${r.shop})`, s);
    });
    toast('추가 보상에 합의했어요', 'success');
  };
  const decline = () => {
    if (server.on) {
      server.run((api) => api.applications.requesterDecline(a.id), (m) => toast(m, 'error'))
        .then((ok) => { if (ok) { toast('이 지원자를 거절했어요'); nav('s07', { id: r.id }); } });
      return;
    }
    store.set((s) => { const x = s.applications.find((y) => y.id === a.id); x.declined = true; });
    toast('이 지원자를 거절했어요');
    nav('s07', { id: r.id });
  };

  const cta = h('div', { class: 'cta-bar' });
  if (locked || agreed || owner) {
    cta.append(
      h('div', { class: 'cta-note' }, a.declined ? '거절한 지원자예요.' : '근무 확정은 사장님 승인과 최종 선택 뒤에 이뤄져요.'),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', onclick: () => nav('s07', { id: r.id }) }, '목록'),
        owner ? h('button', { class: 'btn btn-primary', onclick: () => nav('s10', { token: r.ownerToken }) }, '승인 화면으로')
        : a.ownerApproved === true && !a.declined
          ? h('button', { class: 'btn btn-primary', onclick: () => nav('s11', { id: r.id, pick: a.id }) }, '선택하기')
          : h('button', { class: 'btn btn-primary', onclick: () => nav('s09', { id: r.id }) }, '사장님께 승인 요청'),
      ),
    );
  } else {
    cta.append(
      h('div', { class: 'cta-note' }, '수락하면 추가 보상에 합의돼요. 근무 확정은 사장님 승인과 최종 선택 뒤에 이뤄져요.'),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn', onclick: decline }, '거절'),
        r.negotiable ? h('button', { class: 'btn', onclick: sendCounter }, '역제안 보내기') : null,
        h('button', { class: 'btn btn-primary', onclick: accept, disabled: waiting }, '수락하기'),
      ),
      waiting ? h('button', { class: 'btn btn-demo btn-sm btn-block mt-sm', onclick: () => {
        if (server.on) {
          server.run((api) => api.as(a.workerId).applications.acceptCounter(a.id), (m) => toast(m, 'error'))
            .then((ok) => ok && toast('데모: 근무자가 역제안을 받아들였어요', 'success'));
          return;
        }
        store.set((s) => acceptCounter(s.applications.find((y) => y.id === a.id)));
        toast('데모: 근무자가 역제안을 받아들였어요', 'success');
      } }, `데모: 근무자가 역제안 +${won(a.counterExtra)} 수락`) : h('span'),
    );
  }
  root.append(cta);
}
