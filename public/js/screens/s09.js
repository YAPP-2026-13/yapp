// S09 사장님 승인 요청 · 링크 공유 (Claude) — 팀 피그마 프레임 36:535
// 링크 #/s10?token=own-r1. file:// · 샌드박스에서도 맞는 링크가 되게 현재 주소에서 해시만 바꾼다.
import { store, nowIso, server } from '../store.js';
import { h, won, nav, toast, fmtDateTime } from '../ui.js';

export const title = '사장님 승인 요청';

export default function render(root, params) {
  const st = store.get();
  const r = st.requests.find((x) => x.id === params.get('id')) || st.requests.find((x) => x.requesterId === st.me.id);
  if (!r) {
    root.append(h('div', { class: 'empty' }, '공유할 대타 요청이 없어요.'));
    return;
  }
  const token = r.ownerToken || `own-${r.id}`;
  const link = `${location.href.split('#')[0]}#/s10?token=${encodeURIComponent(token)}`;
  const shortLink = `solo.exchange/a/${token.replace(/^own-/, '').toUpperCase()}`;
  const httpLike = /^https?:$/.test(location.protocol);
  const apps = st.applications.filter((a) => a.requestId === r.id && !a.declined);
  const approved = apps.filter((a) => a.ownerApproved === true).length;
  const pending = apps.filter((a) => a.ownerApproved == null).length;
  const msg = `사장님, ${String(r.date).slice(5).replace('-', '/')} ${r.start}–${r.end} ${r.shop} 대타 지원자 ${apps.length}명 승인 부탁드려요. (기본 급여 ${won(r.basePay)}, 간편 인증 코드 1225)\n${link}`;

  const markShared = () => server.on ? server.run((a) => a.requests.share(r.id), (m) => toast(m, 'error')) : store.set((s) => {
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
    toast(`${label} 복사했어요`, 'success');
  };

  const linkIcon = h('span', { class: 'svg-icon', 'aria-hidden': 'true', html: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>' });
  const share = (label, fn) => h('button', { class: 'icon-circle', onclick: fn }, h('span', null), h('span', null, label));

  // 승인 상태 한 줄 (QA #21: 승인 뒤에도 '기다리는 중'이 남지 않게. 공유 전 빈 칸은 그리지 않아 null 글자 없음)
  const status = approved
    ? `사장님 승인 ${approved}명${pending ? ` · 승인 대기 ${pending}명` : ''}`
    : `승인 대기 ${pending}명`;

  root.append(
    h('div', { class: 'placeholder', style: 'min-height:120px' }, '링크 공유 일러스트'),
    h('div', { class: 'section-head', style: 'margin-top:24px' },
      h('h2', null, '사장님께 링크를 보내 승인받으세요'),
      h('p', null, '사장님은 앱 설치 없이 링크에서 간편 인증 후 지원자를 여러 명 승인할 수 있어요.'),
    ),
    h('div', { class: 'linkbox' }, linkIcon, h('span', { class: 'link-text', title: link }, shortLink), h('button', { class: 'btn btn-sm', onclick: () => copy(link, '링크를') }, '복사')),
    h('div', { class: 'icon-row', style: 'grid-template-columns:repeat(3,minmax(0,1fr));margin:20px 0' },
      share('카카오톡', () => copy(msg, '카카오톡 메시지를')),
      share('문자', () => copy(msg, '문자 메시지를')),
      share('링크 복사', () => copy(link, '링크를')),
    ),
    h('div', { class: 'info-box' },
      h('div', { class: 'kv-title' }, '사장님께 보이는 정보'),
      h('dl', { class: 'kv' },
        h('dt', null, '근무 정보'), h('dd', null, '일시, 업무, 기본 급여'),
        h('dt', null, '지원자'), h('dd', null, `${apps.length}명 · 이름 일부, 경력, 적합도`),
        h('dt', null, '비공개'), h('dd', null, '연락처, 추가 보상 금액'),
      ),
    ),
    h('div', { class: 'row gap-sm wrap', style: 'margin-top:16px' },
      h('span', { class: 'chip chip-line' }, status),
      h('span', { class: 'small muted' }, `링크는 모집 마감(${fmtDateTime(r.deadline)})까지 유효해요`),
    ),
    h('div', { class: 'mt' },
      httpLike
        ? h('a', { class: 'btn btn-demo btn-sm', href: link, target: '_blank', rel: 'noopener', onclick: markShared }, '데모: 사장님 화면 열기 ↗ (코드 1225)')
        : h('button', { class: 'btn btn-demo btn-sm', onclick: () => { markShared(); nav('s10', { token }); } }, '데모: 사장님 화면 열기 (코드 1225)'),
    ),
    h('div', { class: 'cta-bar' },
      h('div', { class: 'cta-note' }, '새 지원자가 생기면 같은 링크에 자동으로 추가돼요'),
      h('button', { class: 'btn btn-primary btn-block btn-lg', onclick: () => nav('s11', { id: r.id }) }, '승인 결과 보고 최종 선택하기'),
    ),
  );
}
