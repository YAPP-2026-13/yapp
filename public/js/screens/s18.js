import { store, myWorkerIds } from '../store.js';
import { won, nav, toast } from '../ui.js';

export const title = '받은 대기 제안';

const MIN_WAGE = 10320;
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

function isAccepted(status) {
  return status === '대기 계약 확정' || status === 'accepted' || status === '수락';
}

function isRejected(status) {
  return status === '자동 거절' || status === '거절' || status === 'rejected';
}

function badgeClass(status) {
  if (isAccepted(status)) return 'green';
  if (isRejected(status)) return 'red';
  return 'amber';
}

function displayStatus(status) {
  if (!status || status === 'pending') return '제안 접수';
  if (status === 'accepted') return '대기 계약 확정';
  if (status === 'rejected') return '거절';
  return status;
}

export default function render(root) {
  ensureCss();
  let sortBy = 'standbyPay'; // default: 대기 보상 높은 순
  let confirmOfferId = null;

  function renderUI() {
    const state = store.get() || {};
    // 내 대기(내 workerId로 등록한 대기)에 온 제안만 보인다
    const mine = myWorkerIds(state);
    const standbyList = (Array.isArray(state.standby) ? state.standby : []).filter((sb) => mine.includes(sb.workerId));
    const myStandbyIds = standbyList.map((sb) => sb.id);
    const offers = (Array.isArray(state.standbyOffers) ? state.standbyOffers : []).filter((o) => myStandbyIds.includes(o.standbyId));

    const sorted = offers.slice().sort((a, b) => {
      if (sortBy === 'hourly') return Number(b.hourly || 0) - Number(a.hourly || 0);
      if (sortBy === 'total') {
        const ta = Number(a.standbyPay || 0) + Number(a.hourly || 0) * 4;
        const tb = Number(b.standbyPay || 0) + Number(b.hourly || 0) * 4;
        return tb - ta;
      }
      return Number(b.standbyPay || 0) - Number(a.standbyPay || 0);
    });

    const maxStandbyPay = Math.max(1, ...sorted.map((o) => Number(o.standbyPay || 0)));
    const maxHourly = Math.max(1, ...sorted.map((o) => Number(o.hourly || 0)));
    const acceptedOffer = sorted.find((o) => isAccepted(o.status));
    const pendingOffers = sorted.filter((o) => !isAccepted(o.status) && !isRejected(o.status));

    const pipelineSteps = ['대기 가능', '제안 접수', '대기 계약 확정', '대기 중', '호출 요청'];
    const currentStepIdx = acceptedOffer ? 2 : sorted.length > 0 ? 1 : 0;

    root.innerHTML = `
      <div class="ag-wrap">
        <div class="ag-page-head">
          <div>
            <span class="ag-eyebrow green">P1 · 역경매 비교</span>
            <h2 class="ag-page-title">받은 대기 제안</h2>
            <p class="ag-page-desc">여러 사업주의 대기 계약을 비교하고 하나를 확정하세요. 나머지 제안은 자동 거절됩니다.</p>
          </div>
          <span class="ag-ticker up">${sorted.length}건</span>
        </div>

        <div class="ag-card subtle">
          <div class="ag-pipeline">
            ${pipelineSteps
              .map((label, idx) => {
                const cls = idx < currentStepIdx ? 'done' : idx === currentStepIdx ? 'current' : '';
                return `
                  <div class="ag-step ${cls}">
                    <div class="ag-step-dot">${idx < currentStepIdx ? '✓' : idx + 1}</div>
                    <span class="ag-step-label">${esc(label)}</span>
                  </div>
                `;
              })
              .join('')}
          </div>
        </div>

        ${
          acceptedOffer
            ? `
          <div class="ag-card highlight-green">
            <div class="ag-card-head">
              <div>
                <span class="ag-eyebrow green" style="margin-bottom:4px;">대기 계약 확정 완료</span>
                <h3 class="ag-card-title">${esc(acceptedOffer.ownerShop)}</h3>
              </div>
              <span class="ag-ticker up">확정</span>
            </div>
            <div class="ag-kpi-grid">
              <div class="ag-kpi">
                <span class="ag-kpi-label">미호출 시 확정 대기 보상</span>
                <span class="ag-kpi-val green ag-num">${won(acceptedOffer.standbyPay || 0)}</span>
              </div>
              <div class="ag-kpi">
                <span class="ag-kpi-label">호출 시 근무 시급</span>
                <span class="ag-kpi-val ag-num">${won(acceptedOffer.hourly || MIN_WAGE)}</span>
              </div>
            </div>
            <div class="ag-kv-list">
              <div class="ag-kv"><span class="k">호출 조건</span><span class="v">${esc(acceptedOffer.callRule || '사전 합의 조건')}</span></div>
              <div class="ag-kv"><span class="k">기타 제안</span><span class="v red">자동 거절 처리됨</span></div>
            </div>
            <div class="ag-btn-row">
              <button type="button" class="ag-btn sm green" data-nav="s20">긴급 호출 대기 (S20)</button>
              <button type="button" class="ag-btn sm ghost" data-nav="s22">정산 내역 (S22)</button>
            </div>
          </div>
        `
            : ''
        }

        ${
          sorted.length > 0
            ? `
          <div class="ag-card subtle">
            <div class="ag-card-head">
              <span class="ag-card-title" style="font-size:13px;">대기 보상 비교 차트</span>
              <span class="ag-help">미호출 시에도 100% 지급</span>
            </div>
            ${sorted
              .slice(0, 5)
              .map((o) => {
                const pay = Number(o.standbyPay || 0);
                const pct = Math.max(8, Math.round((pay / maxStandbyPay) * 100));
                const best = pay === maxStandbyPay;
                return `
                  <div class="ag-compare-bar">
                    <span class="name">${esc(o.ownerShop || '사업장')}</span>
                    <div class="track"><div class="fill ${best ? 'best' : ''}" style="width:${pct}%"></div></div>
                    <span class="val" style="${best ? 'font-weight:700' : ''}">${won(pay)}</span>
                  </div>
                `;
              })
              .join('')}
          </div>

          <div class="ag-seg" data-role="sort">
            <button type="button" class="ag-seg-btn ${sortBy === 'standbyPay' ? 'active' : ''}" data-sort="standbyPay">대기 보상 순</button>
            <button type="button" class="ag-seg-btn ${sortBy === 'hourly' ? 'active' : ''}" data-sort="hourly">근무 시급 순</button>
            <button type="button" class="ag-seg-btn ${sortBy === 'total' ? 'active' : ''}" data-sort="total">4h 총수익 순</button>
          </div>
        `
            : ''
        }

        ${
          sorted.length < 2
            ? `
          <div class="ag-banner">
            <span>💡</span>
            <div style="flex:1;">
              비교할 대기 제안이 부족한가요? 예시 제안 3건을 불러와 역경매 비교·수락 플로우를 바로 체험할 수 있어요.
              <div style="margin-top:8px;">
                <button type="button" class="ag-btn sm primary" data-seed-offers="1">예시 제안 3건 불러오기</button>
              </div>
            </div>
          </div>
        `
            : ''
        }

        ${
          sorted.length === 0
            ? `<div class="ag-card subtle"><div class="ag-empty">받은 대기 제안이 없어요.<br/><button type="button" class="ag-btn sm ghost" data-nav="s17">사업주 제안 화면 가기 (S17)</button></div></div>`
            : sorted
                .map((o) => {
                  const st = displayStatus(o.status);
                  const accepted = isAccepted(o.status);
                  const rejected = isRejected(o.status);
                  const isBestSb = Number(o.standbyPay || 0) === maxStandbyPay;
                  const isBestHr = Number(o.hourly || 0) === maxHourly;
                  const estTotal = Number(o.standbyPay || 0) + Number(o.hourly || MIN_WAGE) * 4;
                  const sbRef = standbyList.find((x) => x.id === o.standbyId);
                  const siblingPending = pendingOffers.filter((p) => p.standbyId === o.standbyId && p.id !== o.id).length;

                  return `
                    <div class="ag-card ${accepted ? 'highlight-green' : isBestSb && !rejected ? 'selected' : ''}" style="${rejected ? 'opacity:0.58;' : ''}">
                      <div class="ag-card-head">
                        <div style="min-width:0;">
                          <div class="ag-chip-row" style="margin-bottom:5px;">
                            <span class="ag-chip sm ${badgeClass(st)}">${esc(st)}</span>
                            ${isBestSb && !rejected ? '<span class="ag-chip sm green">최고 대기 보상</span>' : ''}
                            ${isBestHr && !rejected ? '<span class="ag-chip sm blue">최고 시급</span>' : ''}
                          </div>
                          <h3 class="ag-card-title">${esc(o.ownerShop || '사업장')}</h3>
                          ${sbRef ? `<div class="ag-list-sub">${esc(sbRef.region || '서울')} · 도착 ${sbRef.arriveMin || 30}분 대기 슬롯</div>` : ''}
                        </div>
                        <div style="text-align:right;flex-shrink:0;">
                          <div class="ag-help">대기 보상</div>
                          <div class="ag-num" style="font-size:19px;font-weight:800;color:${rejected ? 'var(--faint)' : 'var(--text)'};">${won(o.standbyPay || 0)}</div>
                        </div>
                      </div>

                      <div class="ag-kv-list">
                        <div class="ag-kv"><span class="k">호출 시 근무 시급</span><span class="v">${won(o.hourly || MIN_WAGE)}</span></div>
                        <div class="ag-kv"><span class="k">4시간 호출 예상 총액</span><span class="v red">${won(estTotal)}</span></div>
                        <div class="ag-kv"><span class="k">호출 조건</span><span class="v" style="max-width:65%;">${esc(o.callRule || '근무 시작 30분 전 호출')}</span></div>
                        ${o.restriction ? `<div class="ag-kv"><span class="k">활동 제한</span><span class="v" style="max-width:65%;">${esc(o.restriction)}</span></div>` : ''}
                      </div>

                      ${o.message ? `<div class="ag-card subtle" style="padding:10px 12px;font-size:13px;">“${esc(o.message)}”</div>` : ''}

                      ${
                        !accepted && !rejected && !acceptedOffer
                          ? confirmOfferId === o.id
                            ? `
                              <div class="ag-confirm-box">
                                <div><strong>${esc(o.ownerShop)}</strong> 제안을 수락할까요?</div>
                                <div class="ag-help" >
                                  확정 시 동일 대기 시간의 다른 제안 ${siblingPending}건은 자동으로 거절됩니다.
                                </div>
                                <div class="ag-btn-row">
                                  <button type="button" class="ag-btn sm ghost" data-cancel-confirm="1">취소</button>
                                  <button type="button" class="ag-btn sm green" data-accept-id="${esc(o.id)}">최종 확정하기</button>
                                </div>
                              </div>
                            `
                            : `
                              <div class="ag-btn-row">
                                <button type="button" class="ag-btn sm ghost" data-reject-id="${esc(o.id)}">거절</button>
                                <button type="button" class="ag-btn sm green" data-ask-accept="${esc(o.id)}">이 제안 수락</button>
                              </div>
                            `
                          : ''
                      }
                    </div>
                  `;
                })
                .join('')
        }

        <div class="ag-btn-row">
          <button type="button" class="ag-btn sm ghost" data-nav="s16">대기 등록 (S16)</button>
          <button type="button" class="ag-btn sm ghost" data-nav="s17">사업주 제안 (S17)</button>
        </div>
      </div>
    `;

    // Bind sort
    root.querySelectorAll('[data-sort]').forEach((b) => {
      b.addEventListener('click', () => {
        sortBy = b.dataset.sort;
        renderUI();
      });
    });

    // Bind nav
    root.querySelectorAll('[data-nav]').forEach((b) => {
      b.addEventListener('click', () => nav(b.dataset.nav));
    });

    // Seed demo offers for comparison
    root.querySelector('[data-seed-offers]')?.addEventListener('click', () => {
      store.set((s) => {
        if (!Array.isArray(s.standby)) s.standby = [];
        if (!Array.isArray(s.standbyOffers)) s.standbyOffers = [];
        let sbId = s.standby.find((x) => myWorkerIds(s).includes(x.workerId))?.id;
        if (!sbId) {
          sbId = `sb_demo_${Date.now().toString(36)}`;
          s.standby.push({
            id: sbId,
            workerId: s.me?.id || 'u1',
            workerName: s.me?.name || '김솔로',
            start: '2026-12-25T12:00',
            end: '2026-12-25T20:00',
            region: '성수·건대',
            arriveMin: 30,
            standbyPay: 25000,
            hourly: 13000,
            maxHours: 4,
            status: '제안 접수',
          });
        }
        const stamp = Date.now().toString(36);
        const samples = [
          {
            id: `so_a_${stamp}`,
            standbyId: sbId,
            ownerShop: '스노우 로스터리 성수점',
            standbyPay: 45000,
            hourly: 14500,
            callRule: '시작 30분 전 호출 / 최소 3시간 보장',
            restriction: '성수 반경 3km 이내 대기',
            message: '에스프레소 바 결원 대비입니다. 미호출 시에도 45,000원 전액 드려요.',
            status: '제안 접수',
          },
          {
            id: `so_b_${stamp}`,
            standbyId: sbId,
            ownerShop: '산타 버거 건대입구점',
            standbyPay: 32000,
            hourly: 15500,
            callRule: '피크타임(18~22시) 즉시 호출 / 최소 2시간',
            restriction: '자유 이동 가능(30분 내 도착)',
            message: '바쁜 시간대 호출 가능성이 높아 시급을 높게 책정했습니다.',
            status: '제안 접수',
          },
          {
            id: `so_c_${stamp}`,
            standbyId: sbId,
            ownerShop: '윈터 마켓 팝업스토어',
            standbyPay: 25000,
            hourly: 13000,
            callRule: '1시간 전 사전 안내 / 최대 4시간 근무',
            restriction: '음주·수면 불가 / 연락 즉시 확인',
            message: '가벼운 굿즈 판매 보조입니다. 편하게 대기해 주세요!',
            status: '제안 접수',
          },
        ];
        s.standbyOffers.push(...samples);
      });
      toast('비교용 대기 제안 3건을 불러왔어요!');
    });

    // Ask confirm
    root.querySelectorAll('[data-ask-accept]').forEach((b) => {
      b.addEventListener('click', () => {
        confirmOfferId = b.dataset.askAccept;
        renderUI();
      });
    });
    root.querySelectorAll('[data-cancel-confirm]').forEach((b) => {
      b.addEventListener('click', () => {
        confirmOfferId = null;
        renderUI();
      });
    });

    // Accept one, auto-reject others for the same standbyId
    root.querySelectorAll('[data-accept-id]').forEach((b) => {
      b.addEventListener('click', () => {
        const targetId = b.dataset.acceptId;
        let autoRejectedCount = 0;
        let acceptedShop = '';
        store.set((s) => {
          const list = Array.isArray(s.standbyOffers) ? s.standbyOffers : [];
          const picked = list.find((o) => o.id === targetId);
          if (!picked) return;
          acceptedShop = picked.ownerShop || '사업장';
          const targetSbId = picked.standbyId;

          list.forEach((o) => {
            if (o.id === targetId) {
              o.status = '대기 계약 확정';
            } else if ((!targetSbId || o.standbyId === targetSbId) && !isRejected(o.status)) {
              o.status = '자동 거절';
              autoRejectedCount += 1;
            }
          });

          const sb = (s.standby || []).find((x) => x.id === targetSbId);
          if (sb) {
            sb.status = '대기 계약 확정';
            sb.contractOfferId = targetId;
          }

          if (!Array.isArray(s.notifications)) s.notifications = [];
          s.notifications.unshift({
            id: `n_${Date.now().toString(36)}`,
            to: 'owner',
            text: `${acceptedShop} 대기 계약이 확정됐어요. (기타 ${autoRejectedCount}건 자동 거절)`,
            at: new Date().toISOString(),
            read: false,
          });
        });
        confirmOfferId = null;
        toast(`${acceptedShop} 확정 완료! 나머지 ${autoRejectedCount}건 자동 거절됨.`);
      });
    });

    // Reject single
    root.querySelectorAll('[data-reject-id]').forEach((b) => {
      b.addEventListener('click', () => {
        const targetId = b.dataset.rejectId;
        store.set((s) => {
          const picked = (s.standbyOffers || []).find((o) => o.id === targetId);
          if (picked) picked.status = '거절';
        });
        toast('제안을 거절했어요.');
      });
    });
  }

  renderUI();
}
