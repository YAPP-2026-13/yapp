import { store, DEAL_STEPS, DEAL_END } from '../store.js';
import { won, nav, toast } from '../ui.js';
import { setup, esc, uid, emptyState } from './s05.js';

export const title = '사업주 승인';
// 상태 이름은 store.js(DEAL_STEPS·DEAL_END)를 따른다: 최종 선택(selected) 이후 단계와 취소·만료는 승인 변경 불가.
const stepKeys = DEAL_STEPS.map(step => step.key);
const finalStatuses = [...stepKeys.slice(stepKeys.indexOf('selected')), ...Object.keys(DEAL_END)];
const verifiedTokens = new Set();
const maskName = name => { const chars = [...(name || '근무자')]; return chars[0] + '•'.repeat(Math.max(1, chars.length - 1)); };
function isVerified(token) {
  try { return verifiedTokens.has(token) || sessionStorage.getItem(`solo-owner:${token}`) === 'verified'; }
  catch { return verifiedTokens.has(token); }
}

export default function render(root, params) {
  const page = setup(root);
  const state = store.get();
  const token = params.get('token');
  const request = token && state.requests.find(item => item.ownerToken === token);
  if (!request) { emptyState(page, '유효하지 않은 승인 링크예요'); return; }
  if (!isVerified(token)) {
    page.innerHTML = `<header class="cx-hero"><div class="cx-eyebrow">OWNER APPROVAL</div><h1>사장님, 잠깐만<br>확인해 주세요</h1><p class="cx-muted">대타 지원자를 확인하기 전에 매장 확인 코드를 입력해 주세요.</p></header><form class="cx-card" id="cx-owner-auth"><span class="cx-security"><span aria-hidden="true">▣</span>매장 확인 후 지원자 정보가 열려요</span><label class="cx-field"><span>매장 확인 코드</span><input class="cx-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{4}" maxlength="4" required placeholder="0000" aria-describedby="cx-code-help"></label><p class="cx-notice" id="cx-code-help">프로토타입 간편 인증이에요.<br>체험용 확인 코드: <strong>${esc(request.ownerCode || '1225')}</strong></p><p class="cx-error" role="alert" id="cx-code-error"></p><button type="submit" class="cx-btn">확인하고 지원자 보기 <span aria-hidden="true">→</span></button></form><p class="cx-muted cx-small">승인에 필요한 경력과 업무 조건만 표시해요.</p>`;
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
  if (params.get('result') === 'done' && applications.some(item => item.ownerApproved !== null)) {
    const approved = applications.filter(item => item.ownerApproved === true).length;
    const waiting = applications.filter(item => item.ownerApproved == null).length;
    page.innerHTML = `<section class="cx-card cx-result"><div class="cx-success" aria-hidden="true">✓</div><div class="cx-eyebrow">REVIEW COMPLETE</div><h1>${approved ? `${approved}명의 근무를 승인했어요` : '지원자 전원을 거절했어요'}</h1><p class="cx-muted">${esc(request.shop)} · ${esc(request.date?.slice(5).replace('-', '/'))}<br>요청자와 지원자에게 결과를 알려드렸어요.</p><div class="cx-notice">${approved ? '요청자가 승인된 인원 중 한 명을 선택하고, 근무자가 조건에 동의하면 근무가 확정돼요.' : '새 지원자가 등록되면 이 링크에서 다시 확인할 수 있어요.'}${waiting ? `<br>선택하지 않은 ${waiting}명은 승인 대기로 남아 있어요.` : ''}</div><button class="cx-btn" id="cx-review-again">지원자 목록 다시 보기</button></section>`;
    page.querySelector('#cx-review-again').onclick = () => nav('s10', { token });
    return;
  }
  const finalized = finalStatuses.includes(request.status) || applications.some(item => item.selected || item.agreed);
  page.innerHTML = `<header class="cx-hero"><div class="cx-eyebrow">OWNER APPROVAL</div><h1>함께 일할 수 있는 분을<br>모두 골라주세요</h1><p class="cx-muted">여러 명을 승인할 수 있어요. 최종 선택은 요청자가 진행해요.</p></header>
    <section class="cx-card"><span class="cx-security"><span aria-hidden="true">✓</span>매장 확인 완료</span><h2>${esc(request.shop)}</h2><p class="cx-muted">${esc(request.address)}</p><div class="cx-row"><span>근무 일시</span><strong>${esc(request.date?.slice(5).replace('-', '/'))} · ${esc(request.start)}–${esc(request.end)}</strong></div><div class="cx-row"><span>휴게시간</span><strong>${Number(request.breakMin) || 0}분</strong></div><div class="cx-row"><span>사업주 기본 급여</span><strong>${won(request.basePay)}</strong></div><div class="cx-divider"></div><div class="cx-field"><span>업무 내용</span><p class="cx-muted cx-break">${esc(request.tasks || '등록된 업무 내용이 없어요.')}</p></div>${request.needExp ? `<div class="cx-field"><span>필요 경험</span><p class="cx-muted cx-break">${esc(request.needExp)}</p></div>` : ''}</section>
    <form class="cx-stack" id="cx-owner-review"><div class="cx-section-head"><h2>지원자 <span class="cx-badge-count">${applications.length}</span></h2>${applications.length && !finalized ? '<button type="button" class="cx-text-btn" id="cx-select-all">전체 선택</button>' : ''}</div>
      <p class="cx-muted cx-small">개인 연락처는 공개하지 않아요. 이름은 일부 가려서 표시해요.</p>
      ${applications.length ? applications.map(application => {
        const worker = state.workers.find(item => item.id === application.workerId);
        return `<label class="cx-choice cx-applicant"><input type="checkbox" name="approved" value="${esc(application.id)}" aria-label="${esc(maskName(worker?.name))} 지원자 승인" ${application.ownerApproved === true ? 'checked' : ''} ${finalized ? 'disabled' : ''}><span class="cx-applicant-main"><span class="cx-section-head"><strong>${esc(maskName(worker?.name))}</strong><span class="cx-chip ${application.ownerApproved === true ? 'cx-chip--green' : ''}">${application.ownerApproved === true ? '승인 완료' : application.ownerApproved === false ? '거절' : '승인 대기'}</span></span><span class="cx-muted cx-small">${esc((worker?.categories || []).join(' · ') || '업무 유형 미등록')} · 경력 ${Number(worker?.expYears) || 0}년${worker?.trust ? ` · 신뢰도 ${Number(worker.trust).toFixed(1)}` : ''}</span>${worker?.certs?.length ? `<span class="cx-chip-row">${worker.certs.map(cert => `<span class="cx-chip">${esc(cert)}</span>`).join('')}</span>` : ''}<span class="cx-row"><span>제안 총보상</span><strong>${won(Number(request.basePay) + Number(application.proposedExtra || 0))}</strong></span><span class="cx-muted cx-small">기본 ${won(request.basePay)} + 추가 ${won(application.proposedExtra || 0)}</span></span></label>`;
      }).join('') : '<section class="cx-card cx-empty"><h2>아직 지원자가 없어요</h2><p>새 지원자가 등록되면 이 링크에서 확인해 주세요.</p></section>'}
      ${finalized ? '<p class="cx-notice">확정되었거나 종료된 요청이라 승인 결과를 변경할 수 없어요.</p>' : applications.length ? '<p class="cx-notice">선택한 지원자만 승인돼요. 선택하지 않은 지원자는 승인 대기로 남고, 거절은 ‘지원자 전체 거절’에서만 해요. 근무 조건이 변경되면 다시 승인해 주세요.</p><p class="cx-error" role="alert" id="cx-owner-error"></p><div class="cx-actions"><button class="cx-btn" type="submit" id="cx-approve">선택한 지원자 승인</button><button class="cx-btn cx-btn--ghost" type="button" id="cx-reject">지원자 전체 거절</button></div><section class="cx-card" id="cx-reject-confirm" hidden><h3>지원자 전원을 거절할까요?</h3><p class="cx-muted cx-small">요청자와 모든 지원자에게 거절 결과가 전달돼요.</p><div class="cx-grid2"><button type="button" class="cx-btn cx-btn--secondary" id="cx-reject-cancel">돌아가기</button><button type="button" class="cx-btn cx-btn--danger" id="cx-reject-final">전체 거절하기</button></div></section>' : ''}
    </form>`;
  if (!applications.length || finalized) return;
  const form = page.querySelector('form');
  const choices = [...form.querySelectorAll('[name=approved]')];
  const updateCount = () => { const count = choices.filter(input => input.checked).length; page.querySelector('#cx-approve').textContent = count ? `${count}명 승인하고 결과 보내기` : '승인할 지원자를 선택해 주세요'; page.querySelector('#cx-approve').disabled = !count; page.querySelector('#cx-select-all').textContent = count === choices.length ? '전체 선택 해제' : '전체 선택'; };
  choices.forEach(input => { input.onchange = updateCount; });
  page.querySelector('#cx-select-all').onclick = () => { const check = !choices.every(input => input.checked); choices.forEach(input => { input.checked = check; }); updateCount(); };
  page.querySelector('#cx-reject').onclick = () => { page.querySelector('#cx-reject-confirm').hidden = false; page.querySelector('#cx-reject-final').focus(); };
  page.querySelector('#cx-reject-cancel').onclick = () => { page.querySelector('#cx-reject-confirm').hidden = true; page.querySelector('#cx-reject').focus(); };
  // 체크한 사람만 승인(true). 체크 안 한 대기자는 그대로 null, 이전에 승인했다가 체크를 푼 사람은 대기(null)로 되돌린다.
  // 거절(false)은 '지원자 전체 거절'(rejectAll)에서만. 알림은 상태가 바뀐 지원자에게만 보낸다.
  const saveDecision = (approvedIds, rejectAll = false) => {
    form.querySelectorAll('button').forEach(button => { button.disabled = true; });
    const reviewedIds = new Set(applications.map(item => item.id));
    store.set(next => {
      const at = new Date().toISOString();
      next.applications.filter(item => reviewedIds.has(item.id)).forEach(application => {
        const before = application.ownerApproved ?? null;
        const after = rejectAll ? false : approvedIds.has(application.id) ? true : before === true ? null : before;
        if (after === before) return;
        application.ownerApproved = after;
        next.notifications.push({ id: uid('n'), to: application.workerId, text: `${request.shop}: 사업주가 대타 지원을 ${after === true ? '승인했어요' : after === false ? '거절했어요' : '승인 대기로 되돌렸어요'}.`, at, read: false });
      });
      next.notifications.push({ id: uid('n'), to: request.requesterId, text: approvedIds.size ? `${request.shop}: 사업주가 지원자 ${approvedIds.size}명을 승인했어요. 최종 근무자를 선택해 주세요.` : `${request.shop}: 사업주가 지원자 전원을 거절했어요.`, at, read: false });
    });
    toast('승인 결과를 전달했어요.');
    nav('s10', { token, result: 'done' });
  };
  form.onsubmit = event => { event.preventDefault(); const selected = new Set(choices.filter(input => input.checked).map(input => input.value)); if (selected.size) saveDecision(selected); };
  page.querySelector('#cx-reject-final').onclick = () => saveDecision(new Set(), true);
  updateCount();
}
