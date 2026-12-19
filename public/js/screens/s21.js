import { store } from '../store.js';
import { won, nav, toast } from '../ui.js';

export const title = '근무 인증';

const CSS_HREF = './css/antigravity.css';

function ensureCss() {
  if (!document.querySelector('link[href*="antigravity.css"]')) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = CSS_HREF;
    link.setAttribute('data-ag-css', '1');
    document.head.appendChild(link);
  }
}

function esc(v) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// '2026-12-24T20:00' → '20:00'
const hm = (v) => (String(v || '').match(/(\d{2}:\d{2})/) || [])[1] || '';

export default function render(root, params) {
  ensureCss();
  const state = store.get() || {};
  // S20 긴급 호출에서 오면 ?em=, 대타 거래에서 오면 ?id= 로 그 근무를 보여 준다
  const em = params?.get('em') && (state.emergencies || []).find((e) => e.id === params.get('em'));
  const activeReq = em
    ? { shop: em.shop, date: (String(em.start || '').match(/^\d{4}-\d{2}-\d{2}/) || [])[0], start: hm(em.start), end: hm(em.end), basePay: em.basePay, extraPay: em.urgentExtra }
    : (state.requests || []).find((r) => r.id === params?.get('id')) || (state.requests || [])[0];
  const shopName = activeReq?.shop || '매장';
  const shiftDate = activeReq?.date || '2026-12-25';
  const shiftTime = activeReq ? `${activeReq.start || '18:00'} ~ ${activeReq.end || '22:00'}` : '18:00 ~ 22:00';
  const basePay = Number(activeReq?.basePay) || 0;
  const extraPay = Number(activeReq?.extraPay) || 0;

  let step = 1; // 0: 출근 전, 1: 출근 완료, 2: 휴게 중, 3: 퇴근·완료 요청, 4: 사업주 확인 완료
  let photoAttached = false;

  const times = {
    in: '17:56',
    breakStart: '19:45',
    out: '22:02',
    ownerOk: '22:08',
  };

  function renderUI() {
    const now = new Date();
    const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const labels = ['출근 인증', '휴게 기록', '퇴근 인증', '최종 확인'];

    root.innerHTML = `
      <div class="ag-wrap">
        <div class="ag-page-head">
          <div>
            <span class="ag-eyebrow green">P2 · 근무 인증 (목업)</span>
            <h2 class="ag-page-title">출퇴근 · 근무 완료 인증</h2>
            <p class="ag-page-desc">사업주와 근무자 양측이 완료를 확인하면 예치된 추가 보상이 정산됩니다.</p>
          </div>
          <span class="ag-ticker up ag-num">${clock}</span>
        </div>

        <div class="ag-card highlight-green">
          <div class="ag-card-head">
            <div>
              <h3 class="ag-card-title">${esc(shopName)}</h3>
              <div class="ag-list-sub">${esc(shiftDate)} · ${esc(shiftTime)}</div>
            </div>
            <span class="ag-chip sm green">GPS 반경 42m</span>
          </div>

          <div class="ag-pipeline">
            ${labels
              .map((lbl, idx) => {
                const cls = idx < step ? 'done' : idx === step ? 'current' : '';
                return `
                  <div class="ag-step ${cls}">
                    <div class="ag-step-dot">${idx < step ? '✓' : idx + 1}</div>
                    <span class="ag-step-label">${lbl}</span>
                  </div>
                `;
              })
              .join('')}
          </div>

          <div class="ag-kpi-grid">
            <div class="ag-kpi">
              <span class="ag-kpi-label">출근 시각</span>
              <span class="ag-kpi-val green ag-num">${step >= 1 ? times.in : '--:--'}</span>
              <span class="ag-kpi-sub">${step >= 1 ? '정상 출근 인증' : '인증 대기'}</span>
            </div>
            <div class="ag-kpi">
              <span class="ag-kpi-label">퇴근 시각</span>
              <span class="ag-kpi-val ag-num">${step >= 3 ? times.out : '--:--'}</span>
              <span class="ag-kpi-sub">${step >= 3 ? '퇴근 체크 완료' : '근무 진행 중'}</span>
            </div>
          </div>
        </div>

        <div class="ag-card">
          <div class="ag-card-head">
            <h3 class="ag-card-title">인증 체크리스트</h3>
            <span class="ag-chip sm amber">시뮬레이션</span>
          </div>

          <div class="ag-list-item">
            <div class="ag-avatar green" style="width:34px;height:34px;font-size:13px;">1</div>
            <div class="ag-list-body">
              <div class="ag-list-title">매장 위치 출근 체크인</div>
              <div class="ag-list-sub">${step >= 1 ? `${times.in} · 매장 반경 42m 확인 완료` : '도착 후 체크인 버튼을 눌러 주세요'}</div>
            </div>
            <span class="ag-chip sm ${step >= 1 ? 'green' : 'amber'}">${step >= 1 ? '완료' : '대기'}</span>
          </div>

          <div class="ag-list-item">
            <div class="ag-avatar ${step >= 2 ? 'green' : ''}" style="width:34px;height:34px;font-size:13px;">2</div>
            <div class="ag-list-body">
              <div class="ag-list-title">휴게시간 확인 (30분)</div>
              <div class="ag-list-sub">${step >= 2 ? `${times.breakStart} 휴게 기록 저장됨` : '근무 중 휴게 시작·종료 기록'}</div>
            </div>
            <span class="ag-chip sm ${step >= 2 ? 'green' : ''}">${step >= 2 ? '완료' : '예정'}</span>
          </div>

          <div class="ag-list-item">
            <div class="ag-avatar ${step >= 3 ? 'green' : ''}" style="width:34px;height:34px;font-size:13px;">3</div>
            <div class="ag-list-body">
              <div class="ag-list-title">퇴근 인증 및 인수인계</div>
              <div class="ag-list-sub">${step >= 3 ? `${times.out} · 퇴근 인증 제출 완료` : '근무 종료 후 퇴근 인증을 진행하세요'}</div>
            </div>
            <span class="ag-chip sm ${step >= 3 ? 'green' : ''}">${step >= 3 ? '완료' : '예정'}</span>
          </div>

          <div class="ag-list-item">
            <div class="ag-avatar ${step >= 4 ? 'green' : ''}" style="width:34px;height:34px;font-size:13px;">4</div>
            <div class="ag-list-body">
              <div class="ag-list-title">사업주 완료 승인</div>
              <div class="ag-list-sub">${step >= 4 ? `${times.ownerOk} · 양측 확인 완료 → 정산 대기 해제` : '퇴근 인증 후 사업주가 최종 확인합니다'}</div>
            </div>
            <span class="ag-chip sm ${step >= 4 ? 'green' : 'blue'}">${step >= 4 ? '승인됨' : '대기'}</span>
          </div>
        </div>

        <div class="ag-card subtle">
          <div class="ag-card-head">
            <strong style="font-size:13px;">현장 증빙 사진 (선택)</strong>
            <span class="ag-chip sm ${photoAttached ? 'green' : ''}">${photoAttached ? '첨부됨' : '미첨부'}</span>
          </div>
          <button type="button" class="ag-btn ghost block" data-toggle-photo="1" style="border-style:dashed;padding:18px;">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"></path>
              <circle cx="12" cy="13" r="4"></circle>
            </svg>
            ${photoAttached ? '증빙 사진 첨부 완료 (모의)' : '매장 도착 인증 사진 모의 첨부'}
          </button>
          <span class="ag-help">실제 파일 업로드는 하지 않는 해커톤 목업입니다.</span>
        </div>

        <div class="ag-card">
          <div class="ag-kv-list">
            <div class="ag-kv"><span class="k">기본 급여 (사업주 지급)</span><span class="v">${won(basePay)}</span></div>
            <div class="ag-kv"><span class="k">추가 보상 (예치 중)</span><span class="v green">+${won(extraPay)}</span></div>
            <hr class="ag-divider" />
            <div class="ag-kv"><span class="k"><strong>정산 예정 총액</strong></span><span class="v red" style="font-size:16px;">${won(basePay + extraPay)}</span></div>
          </div>

          <div class="ag-btn-row">
            ${step < 4 ? `<button type="button" class="ag-btn primary" data-advance="1">${step === 1 ? '휴게 기록하기' : step === 2 ? '퇴근 인증하기' : step === 3 ? '사업주 확인 모의' : '출근 인증하기'}</button>` : `<button type="button" class="ag-btn green" data-nav="s22">정산 내역 확인하기 →</button>`}
            <button type="button" class="ag-btn ghost" data-nav="s22">정산 보기</button>
          </div>
        </div>

        <p class="ag-note">P2 목업 화면입니다. 실제 GPS 인증·사진 저장·결제 정산은 연동되지 않았습니다.</p>
      </div>
    `;

    root.querySelector('[data-toggle-photo]')?.addEventListener('click', () => {
      photoAttached = !photoAttached;
      toast(photoAttached ? '증빙 사진을 모의 첨부했어요.' : '첨부를 해제했어요.');
      renderUI();
    });
    root.querySelector('[data-advance]')?.addEventListener('click', () => {
      step = Math.min(4, step + 1);
      const msgs = ['', '출근 인증 완료!', '휴게시간 기록 완료!', '퇴근 인증 완료! 사업주 확인을 요청했어요.', '사업주 최종 확인 완료! 정산 가능 상태입니다.'];
      toast(msgs[step]);
      renderUI();
    });
    root.querySelectorAll('[data-nav]').forEach((b) => {
      b.addEventListener('click', () => nav(b.dataset.nav));
    });
  }

  renderUI();
}
