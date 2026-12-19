// S09 승인 링크 공유: #/s10?token=own-r1 링크 복사 (Claude)
import { store, nowIso } from '../store.js';
import { h, won, nav, toast } from '../ui.js';

export const title = '승인 링크 공유';

export default function render(root, params) {
  const st = store.get();
  const r = st.requests.find((x) => x.id === params.get('id')) || st.requests.find((x) => x.requesterId === st.me.id);
  if (!r) {
    root.append(h('div', { class: 'empty' }, '공유할 대타 요청이 없어요.'));
    return;
  }
  const token = r.ownerToken || `own-${r.id}`;
  // file:// 이나 샌드박스(origin이 'null')에서도 맞는 링크가 되게 현재 주소에서 해시만 바꾼다
  const link = `${location.href.split('#')[0]}#/s10?token=${encodeURIComponent(token)}`;
  const httpLike = /^https?:$/.test(location.protocol);
  const apps = st.applications.filter((a) => a.requestId === r.id);
  const approved = apps.filter((a) => a.ownerApproved === true).length;
  const pending = apps.filter((a) => a.ownerApproved == null).length;
  const msg = `사장님, ${String(r.date).slice(5).replace('-', '/')} ${r.start}–${r.end} ${r.shop} 대타 지원자 ${apps.length}명 승인 부탁드려요. (기본 급여 ${won(r.basePay)})\n${link}`;

  const markShared = () => store.set((s) => {
    const x = s.requests.find((y) => y.id === r.id);
    if (!x) return;
    if (!x.sharedAt) x.sharedAt = nowIso();
    if (['recruiting', 'applied'].includes(x.status)) x.status = 'pending_approval';
    store.notify(s.owner?.id || 'owner', `대타 승인 요청이 도착했어요. (${r.shop})`, s);
  });

  const copy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = h('textarea', { style: 'position:fixed;opacity:0' }, text);
      document.body.append(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    markShared();
    toast(`${label}을(를) 복사했어요`, 'success');
  };

  root.append(
    h('div', { class: 'section-head' }, h('h2', null, '사장님께 승인 링크 보내기'), h('p', { class: 'muted small' }, '사장님은 로그인 없이 링크로 들어와 지원자를 여러 명 승인하거나 거절해요.')),
    h('div', { class: 'card' },
      h('div', { class: 'card-title' }, r.shop),
      h('div', { class: 'card-sub' }, `지원 ${apps.length}명 · 승인 ${approved}명 · 대기 ${pending}명`),
      h('div', { class: 'linkbox mt' }, h('code', null, link), h('button', { class: 'btn btn-sm btn-primary', onclick: () => copy(link, '링크') }, '복사')),
      h('div', { class: 'hint mt-sm' }, '간편 인증 코드(데모): 1225'),
    ),
    h('div', { class: 'card' },
      h('div', { class: 'label' }, '보낼 메시지'),
      h('pre', { class: 'small', style: 'white-space:pre-wrap;margin:8px 0;font-family:inherit' }, msg),
      h('button', { class: 'btn btn-sm', onclick: () => copy(msg, '메시지') }, '메시지째 복사'),
    ),
    r.sharedAt ? h('div', { class: 'small green mt' }, '✓ 공유함 · 사장님 승인을 기다리는 중') : null,
    h('div', { class: 'bottom-cta btn-row' },
      httpLike
        ? h('a', { class: 'btn', href: link, target: '_blank', rel: 'noopener', onclick: markShared }, '사장님 화면 열기 ↗')
        : h('button', { class: 'btn', onclick: () => { markShared(); nav('s10', { token }); } }, '사장님 화면 열기'),
      h('button', { class: 'btn btn-primary', onclick: () => nav('s11', { id: r.id }) }, '최종 선택으로'),
    ),
  );
}
