import { store, DEAL_STEPS, DEAL_END, server } from '../store.js';
import { won, nav, toast } from '../ui.js';
import { setup, esc, emptyState, notify, maskName, dayLabel } from './s05.js';

// S10 사장님 승인 — 피그마 와이어프레임 v0.2 (노드 37:463). 추가 보상 금액과 연락처는 사장님께 보이지 않는다.
export const title = '사장님 승인';
// 상태 이름은 store.js(DEAL_STEPS·DEAL_END)를 따른다: 최종 선택(selected) 이후 단계와 취소·만료는 승인 변경 불가.
const stepKeys = DEAL_STEPS.map(step => step.key);
const finalStatuses = [...stepKeys.slice(stepKeys.indexOf('selected')), ...Object.keys(DEAL_END)];
const verifiedTokens = new Set();
const lockIcon = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>';
function isVerified(token) {
  try { return verifiedTokens.has(token) || sessionStorage.getItem(`solo-owner:${token}`) === 'verified'; }
  catch { return verifiedTokens.has(token); }
}
function expText(years) {
  const value = Number(years) || 0;
  if (!value) return '';
  return value < 1 ? `${Math.round(value * 12)}개월` : `${Math.round(value * 10) / 10}년`;
}

export default function render(root, params) {
  const page = setup(root);
  const state = store.get();
  const token = params.get('token');
  const request = token && state.requests.find(item => item.ownerToken === token);
  if (!request) { emptyState(page, '유효하지 않은 승인 링크예요'); return; }
  if (!isVerified(token)) {
    page.innerHTML = `<header class="cx-head"><h1>사장님, 잠깐만 확인해 주세요</h1><p class="cx-sub">대타 지원자를 확인하기 전에 매장 확인 코드를 입력해 주세요.</p></header>
      <form class="cx-form" id="cx-owner-auth" novalidate><div class="cx-input"><input class="cx-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{4}" maxlength="4" required placeholder="0000" aria-label="매장 확인 코드" aria-describedby="cx-code-help"></div><p class="cx-box cx-note" id="cx-code-help">프로토타입 간편 인증이에요. 체험용 확인 코드: <strong>${esc(request.ownerCode || '1225')}</strong></p><p class="cx-error" role="alert" id="cx-code-error"></p><div class="cx-bottom"><button type="submit" class="cx-btn">확인하고 지원자 보기</button></div></form>`;
    page.querySelector('form').onsubmit = event => {
      event.preventDefault();
      if (page.querySelector('[name=code]').value.trim() !== String(request.ownerCode || '1225')) { page.querySelector('#cx-code-error').textContent = '확인 코드가 맞지 않아요. 다시 입력해 주세요.'; return; }
      verifiedTokens.add(token);
      try { sessionStorage.setItem(`solo-owner:${token}`, 'verified'); } catch { /* The in-memory session still supports the demo. */ }
      render(root, params);
    };
    return;
  }
  const applications = state.applications.filter(item => item.requestId === request.id);
  if (params.get('result') === 'done' && applications.some(item => item.ownerApproved === true || item.ownerApproved === false)) {
    const approved = applications.filter(item => item.ownerApproved === true).length;
    const waiting = applications.filter(item => item.ownerApproved == null).length;
    page.innerHTML = `<section class="cx-result"><div class="cx-result-mark" aria-hidden="true">✓</div><h1>${approved ? `${approved}명을 승인했어요` : '지원자 전원을 거절했어요'}</h1><p class="cx-sub">${esc(request.shop)} · ${esc(dayLabel(request.date))}<br>요청자와 지원자에게 결과를 알려드렸어요.</p><p class="cx-note">${approved ? '요청자가 승인된 분 중 한 명을 고르고, 근무자가 조건에 동의하면 근무가 확정돼요.' : '새 지원자가 등록되면 이 링크에서 다시 확인할 수 있어요.'}${waiting ? `<br>선택하지 않은 ${waiting}명은 승인 대기로 남아 있어요.` : ''}</p></section>
      <div class="cx-btn-col">${approved ? '<button class="cx-btn" id="cx-to-select">요청자 최종 선택으로 가기</button>' : ''}<button class="cx-btn cx-btn--line" id="cx-review-again">지원자 목록 다시 보기</button></div>`;
    page.querySelector('#cx-review-again').onclick = () => nav('s10', { token });
    // 같은 탭(file:// 백업 시연)에서도 최종 선택으로 바로 이어지게 한다 (QA #27).
    page.querySelector('#cx-to-select')?.addEventListener('click', () => nav('s11', { id: request.id }));
    return;
  }
  const finalized = finalStatuses.includes(request.status) || applications.some(item => item.selected || item.agreed);
  const workerOf = id => state.workers.find(item => item.id === id);
  const subOf = worker => [[worker?.categories?.[0], expText(worker?.expYears)].filter(Boolean).join(' '), worker?.certs?.[0] || (worker?.trust ? '' : '신규')].filter(Boolean).join(' · ') || '경력 정보 없음';
  const date = new Date(`${request.date}T00:00`);
  const md = Number.isNaN(date.getTime()) ? '' : `${date.getMonth() + 1}/${date.getDate()}`;
  page.innerHTML = `
    <p class="cx-pill-lock">${lockIcon}<span>휴대폰 간편 인증 완료 · ${esc(request.ownerPhone || '010-****-1234')}</span></p>
    <header class="cx-head"><h1>대타 승인 요청이 도착했어요</h1><p class="cx-sub">${esc(maskName(request.requesterName))}님이 ${md} 근무 대타를 구하고 있어요. 함께 일해도 괜찮은 분을 모두 승인해주세요.</p></header>
    <section class="cx-box"><p class="cx-box-title">${esc(request.shop)}</p><dl class="cx-kv cx-num"><dt>일시</dt><dd>${esc(dayLabel(request.date))} ${esc(request.start)} – ${esc(request.end)}</dd><dt>업무</dt><dd>${esc(request.tasks || '등록된 업무 내용이 없어요')}</dd><dt>기본 급여</dt><dd>${won(request.basePay)} · 사장님 지급</dd><dt>요청자</dt><dd>${esc(maskName(request.requesterName))} (기존 근무자)</dd></dl></section>
    <form class="cx-form" id="cx-owner-review" novalidate>
      <section class="cx-section"><div class="cx-row-head"><h2 class="cx-label">지원자 ${applications.length}명</h2>${applications.length && !finalized ? '<button type="button" class="cx-link" id="cx-select-all">전체 선택</button>' : ''}</div>
        ${applications.length ? `<div class="cx-list">${applications.map(application => { const worker = workerOf(application.workerId); return `<label class="cx-list-row"><input class="cx-check" type="checkbox" name="approved" value="${esc(application.id)}" aria-label="${esc(maskName(worker?.name))} 지원자 승인" ${application.ownerApproved === true ? 'checked' : ''} ${finalized ? 'disabled' : ''}><span class="cx-avatar" aria-hidden="true"></span><span class="cx-person-copy"><span class="cx-list-name">${esc(maskName(worker?.name))}</span><span class="cx-list-sub">${esc(subOf(worker))}${application.ownerApproved === false ? ' · 거절함' : ''}</span></span></label>`; }).join('')}</div>` : '<p class="cx-box cx-note">아직 지원자가 없어요. 새 지원자가 등록되면 이 링크에서 확인해 주세요.</p>'}
      </section>
      <p class="cx-note">${finalized ? '확정되었거나 종료된 요청이라 승인 결과를 바꿀 수 없어요.' : '추가 보상 금액과 연락처는 사장님께 공개되지 않아요. 근무 조건이 바뀌면 다시 승인을 요청드려요.'}</p>
      ${applications.length && !finalized ? `<section class="cx-box" id="cx-reject-confirm" hidden><p class="cx-box-title">지원자 전원을 거절할까요?</p><p class="cx-note">요청자와 모든 지원자에게 결과가 전달돼요.</p><div class="cx-grid2"><button type="button" class="cx-btn cx-btn--line cx-btn--sm" id="cx-reject-cancel">돌아가기</button><button type="button" class="cx-btn cx-btn--sm" id="cx-reject-final">전체 거절하기</button></div></section>
      <p class="cx-error" role="alert" id="cx-owner-error"></p>
      <div class="cx-bottom"><div class="cx-btn-row"><button class="cx-btn cx-btn--line" type="button" id="cx-reject">전체 거절</button><button class="cx-btn" type="submit" id="cx-approve"></button></div></div>` : ''}
    </form>`;
  if (!applications.length || finalized) return;
  const form = page.querySelector('form');
  const choices = [...form.querySelectorAll('[name=approved]')];
  const updateCount = () => {
    const count = choices.filter(input => input.checked).length;
    const approve = page.querySelector('#cx-approve');
    approve.textContent = count ? `${count}명 승인하기` : '승인할 분을 선택해 주세요';
    approve.disabled = !count;
    page.querySelector('#cx-select-all').textContent = count === choices.length ? '전체 선택 해제' : '전체 선택';
  };
  choices.forEach(input => { input.onchange = updateCount; });
  page.querySelector('#cx-select-all').onclick = () => { const check = !choices.every(input => input.checked); choices.forEach(input => { input.checked = check; }); updateCount(); };
  page.querySelector('#cx-reject').onclick = () => { page.querySelector('#cx-reject-confirm').hidden = false; page.querySelector('#cx-reject-final').focus(); };
  page.querySelector('#cx-reject-cancel').onclick = () => { page.querySelector('#cx-reject-confirm').hidden = true; page.querySelector('#cx-reject').focus(); };
  // 체크한 사람만 승인(true). 체크 안 한 대기자는 그대로 null, 이전에 승인했다가 체크를 푼 사람은 대기(null)로 되돌린다.
  // 거절(false)은 '전체 거절'(rejectAll)에서만. 알림은 상태가 바뀐 지원자에게만, 문구는 PRD 8절을 따른다 (QA #18).
  const saveDecision = (approvedIds, rejectAll = false) => {
    form.querySelectorAll('button').forEach(button => { button.disabled = true; });
    const reviewedIds = new Set(applications.map(item => item.id));
    if (server.on) {
      // 서버 모드: 승인 링크 토큰 + 확인 코드로 서버가 승인·알림을 처리한다
      server.run(a => a.owner.decide(token, String(request.ownerCode || '1225'), { approve: [...approvedIds], rejectAll, reviewed: [...reviewedIds] }), m => { form.querySelectorAll('button').forEach(button => { button.disabled = false; }); toast(m, 'error'); })
        .then(ok => { if (ok) { toast('승인 결과를 전달했어요.'); nav('s10', { token, result: 'done' }); } });
      return;
    }
    store.set(next => {
      next.applications.filter(item => reviewedIds.has(item.id)).forEach(application => {
        const before = application.ownerApproved ?? null;
        const after = rejectAll ? false : approvedIds.has(application.id) ? true : before === true ? null : before;
        if (after === before) return;
        application.ownerApproved = after;
        notify(next, application.workerId, `${after === true ? '사장님이 근무를 승인했어요.' : after === false ? '사장님이 근무를 승인하지 않았어요.' : '사장님이 승인을 보류했어요.'} (${request.shop})`);
      });
      notify(next, request.requesterId, approvedIds.size ? `사장님이 근무를 승인했어요. (${request.shop} · ${approvedIds.size}명) 최종 근무자를 선택해 주세요.` : `사장님이 지원자 전원을 승인하지 않았어요. (${request.shop})`);
    });
    toast('승인 결과를 전달했어요.');
    nav('s10', { token, result: 'done' });
  };
  form.onsubmit = event => { event.preventDefault(); const selected = new Set(choices.filter(input => input.checked).map(input => input.value)); if (selected.size) saveDecision(selected); };
  page.querySelector('#cx-reject-final').onclick = () => saveDecision(new Set(), true);
  updateCount();
}
