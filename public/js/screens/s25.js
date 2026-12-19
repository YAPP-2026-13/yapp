import { store } from '../store.js';
import { won, nav, toast } from '../ui.js';

export const title = '노동 시세판';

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

function shortWon(n) {
  const v = Math.round(Number(n) || 0);
  if (Math.abs(v) >= 10000) {
    const man = v / 10000;
    return `${man % 1 === 0 ? man.toFixed(0) : man.toFixed(1)}만`;
  }
  return `${v.toLocaleString('ko-KR')}`;
}

function buildMarketData(state) {
  const requests = Array.isArray(state.requests) ? state.requests : [];
  const applications = Array.isArray(state.applications) ? state.applications : [];
  const workers = Array.isArray(state.workers) ? state.workers : [];

  const cafeReqs = requests.filter((r) => !r.category || r.category === '카페');
  const firstCafe = cafeReqs[0] || requests[0];
  const cafeBase = Number(firstCafe?.basePay) || 75000;

  // Merge real request bids into extra-pay orderbook buckets
  const bidMap = new Map();
  const askMap = new Map();

  const pushBucket = (map, price, qty = 1) => {
    const p = Math.round((Number(price) || 0) / 1000) * 1000;
    if (p <= 0) return;
    map.set(p, (map.get(p) || 0) + qty);
  };

  requests.forEach((r) => {
    const extra = Number(r.extraPay) || 0;
    if (extra > 0) pushBucket(bidMap, extra, 1);
  });

  applications.forEach((a) => {
    const prop = Number(a.proposedExtra) || 0;
    if (prop > 0) pushBucket(askMap, prop, 1);
  });

  // Fallback mock depth for rich exchange feel
  [
    [25000, 3],
    [24000, 2],
    [22000, 5],
    [20000, 6],
    [18000, 4],
    [15000, 2],
  ].forEach(([p, q]) => {
    if (!bidMap.has(p)) bidMap.set(p, q);
  });

  [
    [27000, 2],
    [29000, 4],
    [30000, 5],
    [32000, 3],
    [35000, 4],
    [38000, 2],
  ].forEach(([p, q]) => {
    if (!askMap.has(p)) askMap.set(p, q);
  });

  const cafeBids = [...bidMap.entries()]
    .sort((a, b) => b[0] - a[0])
    .slice(0, 6)
    .map(([extra, qty]) => ({ extra, total: cafeBase + extra, qty }));

  const cafeAsks = [...askMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .slice(0, 6)
    .map(([extra, qty]) => ({ extra, total: cafeBase + extra, qty }));

  // Build confirmed trades list from confirmed/selected applications + mock
  const liveTrades = applications
    .filter((a) => a.agreed || a.selected || a.ownerApproved === true)
    .map((a, idx) => {
      const req = requests.find((r) => r.id === a.requestId) || firstCafe;
      const base = Number(req?.basePay) || cafeBase;
      const extra = Number(a.proposedExtra) || Number(req?.extraPay) || 25000;
      const isConfirmed = Boolean(a.agreed && a.selected);
      return {
        time: `${11 - (idx % 3)}:${String(48 - idx * 7).padStart(2, '0')}`,
        total: base + extra,
        extra,
        tag: isConfirmed ? '확정' : '합의중',
        dir: extra >= 25000 ? 'up' : 'down',
      };
    });

  const cafeTrades = [
    ...liveTrades,
    { time: '11:42', total: cafeBase + 26000, extra: 26000, tag: '확정', dir: 'up' },
    { time: '11:31', total: cafeBase + 25000, extra: 25000, tag: '확정', dir: 'down' },
    { time: '11:18', total: cafeBase + 27000, extra: 27000, tag: '긴급', dir: 'up' },
    { time: '10:55', total: cafeBase + 24000, extra: 24000, tag: '확정', dir: 'down' },
    { time: '10:39', total: cafeBase + 23000, extra: 23000, tag: '확정', dir: 'up' },
    { time: '10:12', total: cafeBase + 22000, extra: 22000, tag: '확정', dir: 'up' },
  ].slice(0, 7);

  const workerCount = Math.max(workers.length, 6);

  return [
    {
      id: 'cafe-mapo',
      short: '카페 · 마포',
      pair: '12/24 18-22시 · 카페 · 서울 마포',
      category: '카페',
      basePay: cafeBase,
      lastExtra: 26000,
      openExtra: 22000,
      changePct: 18.2,
      highExtra: 32000,
      lowExtra: 18000,
      volume: 14 + requests.length,
      activeWorkers: workerCount,
      candles: [
        { t: '06h', o: 18000, h: 21000, l: 17000, c: 20000, askAvg: 24000, vol: 2 },
        { t: '08h', o: 20000, h: 22000, l: 19000, c: 19500, askAvg: 25000, vol: 3 },
        { t: '10h', o: 19500, h: 23500, l: 19000, c: 22500, askAvg: 26500, vol: 5 },
        { t: '12h', o: 22500, h: 25000, l: 21500, c: 24000, askAvg: 28000, vol: 4 },
        { t: '14h', o: 24000, h: 26000, l: 22000, c: 23000, askAvg: 27500, vol: 6 },
        { t: '16h', o: 23000, h: 27000, l: 22500, c: 25500, askAvg: 29000, vol: 7 },
        { t: '18h', o: 25500, h: 29500, l: 24500, c: 28500, askAvg: 32000, vol: 9 },
        { t: '20h', o: 28500, h: 31000, l: 26500, c: 27000, askAvg: 31000, vol: 8 },
        { t: '22h', o: 27000, h: 28500, l: 25000, c: 26000, askAvg: 29500, vol: 5 },
      ],
      bids: cafeBids,
      asks: cafeAsks,
      trades: cafeTrades,
    },
    {
      id: 'food-seongsu',
      short: '음식점 · 성수',
      pair: '12/25 18-22시 · 음식점 · 서울 성수',
      category: '음식점',
      basePay: 80000,
      lastExtra: 34000,
      openExtra: 28000,
      changePct: 21.4,
      highExtra: 42000,
      lowExtra: 25000,
      volume: 19,
      activeWorkers: 8,
      candles: [
        { t: '06h', o: 26000, h: 29000, l: 25000, c: 28000, askAvg: 32000, vol: 3 },
        { t: '08h', o: 28000, h: 31000, l: 27000, c: 30000, askAvg: 34000, vol: 4 },
        { t: '10h', o: 30000, h: 33000, l: 28500, c: 29000, askAvg: 35000, vol: 3 },
        { t: '12h', o: 29000, h: 34000, l: 29000, c: 33000, askAvg: 37500, vol: 6 },
        { t: '14h', o: 33000, h: 36000, l: 31000, c: 32000, askAvg: 38000, vol: 5 },
        { t: '16h', o: 32000, h: 39000, l: 32000, c: 37500, askAvg: 42000, vol: 8 },
        { t: '18h', o: 37500, h: 42000, l: 36000, c: 40000, askAvg: 44500, vol: 10 },
        { t: '20h', o: 40000, h: 41000, l: 34000, c: 35500, askAvg: 40500, vol: 7 },
        { t: '22h', o: 35500, h: 36500, l: 33000, c: 34000, askAvg: 38000, vol: 4 },
      ],
      bids: [
        { extra: 33000, total: 113000, qty: 2 },
        { extra: 32000, total: 112000, qty: 4 },
        { extra: 30000, total: 110000, qty: 5 },
        { extra: 28000, total: 108000, qty: 3 },
        { extra: 25000, total: 105000, qty: 2 },
      ],
      asks: [
        { extra: 35000, total: 115000, qty: 3 },
        { extra: 38000, total: 118000, qty: 4 },
        { extra: 40000, total: 120000, qty: 6 },
        { extra: 42000, total: 122000, qty: 2 },
        { extra: 45000, total: 125000, qty: 1 },
      ],
      trades: [
        { time: '11:51', total: 114000, extra: 34000, tag: '확정', dir: 'up' },
        { time: '11:38', total: 112000, extra: 32000, tag: '확정', dir: 'down' },
        { time: '11:22', total: 118000, extra: 38000, tag: '긴급', dir: 'up' },
        { time: '11:04', total: 111000, extra: 31000, tag: '확정', dir: 'up' },
        { time: '10:47', total: 109000, extra: 29000, tag: '확정', dir: 'down' },
        { time: '10:15', total: 110000, extra: 30000, tag: '확정', dir: 'up' },
      ],
    },
    {
      id: 'sale-gangnam',
      short: '판매/행사 · 강남',
      pair: '12/25 12-18시 · 판매 · 서울 강남',
      category: '판매',
      basePay: 90000,
      lastExtra: 18000,
      openExtra: 20000,
      changePct: -10.0,
      highExtra: 24000,
      lowExtra: 15000,
      volume: 11,
      activeWorkers: 5,
      candles: [
        { t: '06h', o: 21000, h: 24000, l: 20000, c: 22500, askAvg: 26000, vol: 2 },
        { t: '08h', o: 22500, h: 23000, l: 19500, c: 20000, askAvg: 24000, vol: 3 },
        { t: '10h', o: 20000, h: 21500, l: 18500, c: 19500, askAvg: 23000, vol: 4 },
        { t: '12h', o: 19500, h: 22000, l: 19000, c: 21000, askAvg: 24000, vol: 5 },
        { t: '14h', o: 21000, h: 21500, l: 18000, c: 18500, askAvg: 22000, vol: 4 },
        { t: '16h', o: 18500, h: 19500, l: 16500, c: 17000, askAvg: 21000, vol: 3 },
        { t: '18h', o: 17000, h: 18500, l: 15000, c: 16000, askAvg: 20000, vol: 3 },
        { t: '20h', o: 16000, h: 19000, l: 15500, c: 18500, askAvg: 21500, vol: 4 },
        { t: '22h', o: 18500, h: 19500, l: 17000, c: 18000, askAvg: 21000, vol: 2 },
      ],
      bids: [
        { extra: 17000, total: 107000, qty: 3 },
        { extra: 16000, total: 106000, qty: 4 },
        { extra: 15000, total: 105000, qty: 5 },
        { extra: 12000, total: 102000, qty: 2 },
      ],
      asks: [
        { extra: 19000, total: 109000, qty: 2 },
        { extra: 20000, total: 110000, qty: 4 },
        { extra: 22000, total: 112000, qty: 3 },
        { extra: 25000, total: 115000, qty: 2 },
      ],
      trades: [
        { time: '11:44', total: 108000, extra: 18000, tag: '확정', dir: 'down' },
        { time: '11:19', total: 109000, extra: 19000, tag: '확정', dir: 'up' },
        { time: '10:50', total: 107000, extra: 17000, tag: '확정', dir: 'down' },
        { time: '10:21', total: 106000, extra: 16000, tag: '확정', dir: 'down' },
      ],
    },
  ];
}

function renderChartSvg(candles, mode, selectedIdx) {
  const W = 380;
  const H = 186;
  const padL = 8;
  const padR = 46;
  const padT = 14;
  const padB = 42;
  const volH = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allPrices = candles.flatMap((c) => [c.h, c.l, c.askAvg]);
  const rawMin = Math.min(...allPrices);
  const rawMax = Math.max(...allPrices);
  const margin = Math.max(1500, (rawMax - rawMin) * 0.12);
  const minP = rawMin - margin;
  const maxP = rawMax + margin;
  const maxVol = Math.max(1, ...candles.map((c) => c.vol));

  const yOf = (p) => padT + ((maxP - p) / Math.max(1, maxP - minP)) * plotH;
  const stepX = plotW / candles.length;
  const xOf = (i) => padL + stepX * i + stepX / 2;

  // Horizontal grid lines (4 levels)
  const gridLevels = [0, 0.33, 0.66, 1].map((r) => rawMin + (rawMax - rawMin) * r);
  const gridSvg = gridLevels
    .map((lv) => {
      const y = yOf(lv).toFixed(1);
      return `
        <line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="rgba(255,255,255,0.06)" stroke-dasharray="2,3" />
        <text x="${W - padR + 5}" y="${Number(y) + 3}" fill="#6f7684" font-size="9" font-variant-numeric="tabular-nums">${shortWon(lv)}</text>
      `;
    })
    .join('');

  // Dotted proposal (제안가) average line per PRD 14
  const askPts = candles.map((c, i) => `${xOf(i).toFixed(1)},${yOf(c.askAvg).toFixed(1)}`).join(' ');
  const askLine = `<polyline points="${askPts}" fill="none" stroke="rgba(255,142,146,0.72)" stroke-width="1.4" stroke-dasharray="3,3" />`;

  let bodySvg = '';
  if (mode === 'candle') {
    const bodyW = Math.max(8, Math.min(18, stepX * 0.56));
    bodySvg = candles
      .map((c, i) => {
        const x = xOf(i);
        const up = c.c >= c.o;
        const color = up ? '#30a46c' : '#e5484d';
        const yH = yOf(c.h);
        const yL = yOf(c.l);
        const yTop = yOf(Math.max(c.o, c.c));
        const yBot = yOf(Math.min(c.o, c.c));
        const h = Math.max(2, yBot - yTop);
        const activeRing = i === selectedIdx ? `<rect x="${(x - stepX / 2 + 2).toFixed(1)}" y="${padT}" width="${(stepX - 4).toFixed(1)}" height="${plotH}" fill="rgba(255,255,255,0.04)" rx="3" />` : '';
        return `
          <g data-candle="${i}" style="cursor:pointer;">
            ${activeRing}
            <line x1="${x.toFixed(1)}" y1="${yH.toFixed(1)}" x2="${x.toFixed(1)}" y2="${yL.toFixed(1)}" stroke="${color}" stroke-width="1.5" />
            <rect x="${(x - bodyW / 2).toFixed(1)}" y="${yTop.toFixed(1)}" width="${bodyW.toFixed(1)}" height="${h.toFixed(1)}" fill="${color}" rx="1.5" />
          </g>
        `;
      })
      .join('');
  } else {
    const linePts = candles.map((c, i) => `${xOf(i).toFixed(1)},${yOf(c.c).toFixed(1)}`).join(' ');
    const areaPts = `${xOf(0).toFixed(1)},${(padT + plotH).toFixed(1)} ${linePts} ${xOf(candles.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)}`;
    const dots = candles
      .map((c, i) => {
        const x = xOf(i).toFixed(1);
        const y = yOf(c.c).toFixed(1);
        const sel = i === selectedIdx;
        return `<circle data-candle="${i}" cx="${x}" cy="${y}" r="${sel ? 4.5 : 2.6}" fill="${sel ? '#ffffff' : '#30a46c'}" stroke="#30a46c" stroke-width="${sel ? 2 : 0}" style="cursor:pointer;" />`;
      })
      .join('');
    bodySvg = `
      <defs>
        <linearGradient id="agExArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#30a46c" stop-opacity="0.34" />
          <stop offset="100%" stop-color="#30a46c" stop-opacity="0.02" />
        </linearGradient>
      </defs>
      <polygon points="${areaPts}" fill="url(#agExArea)" />
      <polyline points="${linePts}" fill="none" stroke="#30a46c" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" />
      ${dots}
    `;
  }

  // Volume mini bars & time labels
  const volBaseY = H - 14;
  const volSvg = candles
    .map((c, i) => {
      const x = xOf(i);
      const barW = Math.max(6, Math.min(14, stepX * 0.44));
      const bh = Math.max(2, (c.vol / maxVol) * (volH - 6));
      const up = c.c >= c.o;
      return `
        <rect x="${(x - barW / 2).toFixed(1)}" y="${(volBaseY - bh).toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" fill="${up ? 'rgba(48,164,108,0.42)' : 'rgba(229,72,77,0.42)'}" rx="1" />
        ${i % 2 === 0 || i === candles.length - 1 ? `<text x="${x.toFixed(1)}" y="${H - 2}" text-anchor="middle" fill="#6f7684" font-size="9">${esc(c.t)}</text>` : ''}
      `;
    })
    .join('');

  return `
    <svg class="ag-ex-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="시간대별 평균 추가 보상 시세 차트">
      ${gridSvg}
      ${askLine}
      ${bodySvg}
      ${volSvg}
    </svg>
  `;
}

export default function render(root) {
  ensureCss();
  const state = store.get() || {};
  const markets = buildMarketData(state);

  let marketId = markets[0].id;
  let chartMode = 'candle'; // 'candle' | 'line'
  let bookUnit = 'extra'; // 'extra' | 'total'
  let selectedCandleIdx = markets[0].candles.length - 1;

  function renderUI() {
    const m = markets.find((x) => x.id === marketId) || markets[0];
    const cIdx = Math.min(selectedCandleIdx, m.candles.length - 1);
    const activeCandle = m.candles[cIdx];
    const lastTotal = m.basePay + m.lastExtra;
    const isUp = m.changePct >= 0;
    const bestBid = m.bids[0];
    const bestAsk = m.asks[0];
    const spread = Math.max(0, (bestAsk?.extra || 0) - (bestBid?.extra || 0));
    const midAskAvg = Math.round(((bestBid?.extra || 0) + (bestAsk?.extra || 0)) / 2);

    const maxBidQty = Math.max(1, ...m.bids.map((b) => b.qty));
    const maxAskQty = Math.max(1, ...m.asks.map((a) => a.qty));

    root.innerHTML = `
      <div class="ag-wrap ag-ex-wrap">
        <div class="ag-ex-pair-strip" role="tablist" aria-label="근무 슬롯 종목">
          ${markets
            .map((mk) => {
              const up = mk.changePct >= 0;
              return `
                <button type="button" class="ag-ex-pair-btn ${mk.id === m.id ? 'active' : ''}" data-market="${esc(mk.id)}">
                  <span>${esc(mk.short)}</span>
                  <span style="color:${up ? '#63d49b' : '#ff8e92'};font-variant-numeric:tabular-nums;">${up ? '+' : ''}${mk.changePct.toFixed(1)}%</span>
                </button>
              `;
            })
            .join('')}
        </div>

        <section class="ag-ex-ticker-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <div style="font-size:14px;font-weight:800;letter-spacing:-0.02em;">${esc(m.pair)}</div>
              <div style="font-size:11px;color:#8a93a2;margin-top:2px;">기본 급여 ${won(m.basePay)} 보장 · 변동 항목은 추가 보상</div>
            </div>
            <span class="ag-chip sm ${isUp ? 'green' : 'red'}">${isUp ? '▲' : '▼'} ${isUp ? '+' : ''}${m.changePct.toFixed(1)}%</span>
          </div>

          <div class="ag-ex-price-main">
            <div>
              <div style="display:flex;align-items:center;gap:6px;margin-bottom:3px;">
                <span class="ag-chip sm green">최근 거래가 (체결)</span>
                <span style="font-size:11px;color:#a1a7b3;">추가 +${won(m.lastExtra)}</span>
              </div>
              <div class="ag-ex-price-val ${isUp ? 'up' : 'down'}">${won(lastTotal)}</div>
            </div>
            <div style="text-align:right;">
              <div style="font-size:10px;color:#a1a7b3;">현재 제안가 평균</div>
              <div class="ag-num" style="font-size:15px;font-weight:800;color:#ff8e92;">${won(m.basePay + midAskAvg)}</div>
              <div style="font-size:10px;color:#6f7684;">거래가와 별도 집계</div>
            </div>
          </div>

          <div class="ag-ex-stats">
            <div class="ag-ex-stat">
              <span class="k">고가(추가)</span>
              <span class="v" style="color:#63d49b;">+${shortWon(m.highExtra)}</span>
            </div>
            <div class="ag-ex-stat">
              <span class="k">저가(추가)</span>
              <span class="v" style="color:#ff8e92;">+${shortWon(m.lowExtra)}</span>
            </div>
            <div class="ag-ex-stat">
              <span class="k">당일 체결</span>
              <span class="v">${m.volume}건</span>
            </div>
            <div class="ag-ex-stat">
              <span class="k">대기 인력</span>
              <span class="v">${m.activeWorkers}명</span>
            </div>
          </div>
        </section>

        <section class="ag-ex-chart-card">
          <div class="ag-ex-chart-controls">
            <div class="ag-ex-mini-tabs">
              <button type="button" class="ag-ex-mini-tab ${chartMode === 'candle' ? 'active' : ''}" data-chart="candle">캔들</button>
              <button type="button" class="ag-ex-mini-tab ${chartMode === 'line' ? 'active' : ''}" data-chart="line">선</button>
            </div>
            <div class="ag-legend" style="gap:8px;font-size:10px;">
              <span class="ag-legend-item"><span class="ag-legend-dot" style="background:#30a46c;"></span>거래가 평균</span>
              <span class="ag-legend-item"><span style="width:10px;border-top:2px dotted #ff8e92;display:inline-block;"></span>제안가 평균</span>
            </div>
          </div>

          <div class="ag-ex-chart-info">
            <span><strong>${esc(activeCandle.t)}</strong> · 시 ${shortWon(activeCandle.o)} / 고 ${shortWon(activeCandle.h)} / 저 ${shortWon(activeCandle.l)} / 종 ${shortWon(activeCandle.c)}</span>
            <span style="color:#ff8e92;">제안 ${shortWon(activeCandle.askAvg)}</span>
          </div>

          ${renderChartSvg(m.candles, chartMode, cIdx)}
          <div style="font-size:10px;color:#6f7684;display:flex;justify-content:space-between;">
            <span>막대: 시간대별 체결 건수 (목업)</span>
            <span>캔들/점을 눌러 상세 확인</span>
          </div>
        </section>

        <section class="ag-ex-ob-card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div>
              <strong style="font-size:13px;">호가창 · 제안가 기준</strong>
              <div style="font-size:10px;color:#8a93a2;">확정 거래가가 아닌 현재 제시·희망 호가입니다</div>
            </div>
            <div class="ag-ex-mini-tabs">
              <button type="button" class="ag-ex-mini-tab ${bookUnit === 'extra' ? 'active' : ''}" data-unit="extra">추가보상</button>
              <button type="button" class="ag-ex-mini-tab ${bookUnit === 'total' ? 'active' : ''}" data-unit="total">총보상</button>
            </div>
          </div>

          <div class="ag-ex-ob-grid">
            <div class="ag-ex-ob-col">
              <div class="ag-ex-ob-head bid">
                <span>건수</span>
                <span>구해요 (제시)</span>
              </div>
              ${m.bids
                .map((b) => {
                  const pct = Math.max(10, Math.round((b.qty / maxBidQty) * 100));
                  const val = bookUnit === 'total' ? won(b.total) : `+${won(b.extra)}`;
                  return `
                    <button type="button" class="ag-ex-ob-row" data-ob-side="bid" data-ob-val="${esc(val)}" data-ob-qty="${b.qty}">
                      <div class="ag-ex-ob-depth bid" style="width:${pct}%"></div>
                      <span class="ag-ex-ob-qty">${b.qty}건</span>
                      <span class="ag-ex-ob-price bid">${esc(val)}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>

            <div class="ag-ex-ob-col">
              <div class="ag-ex-ob-head ask">
                <span>할게요 (희망)</span>
                <span>건수</span>
              </div>
              ${m.asks
                .map((a) => {
                  const pct = Math.max(10, Math.round((a.qty / maxAskQty) * 100));
                  const val = bookUnit === 'total' ? won(a.total) : `+${won(a.extra)}`;
                  return `
                    <button type="button" class="ag-ex-ob-row" data-ob-side="ask" data-ob-val="${esc(val)}" data-ob-qty="${a.qty}">
                      <div class="ag-ex-ob-depth ask" style="width:${pct}%"></div>
                      <span class="ag-ex-ob-price ask">${esc(val)}</span>
                      <span class="ag-ex-ob-qty">${a.qty}건</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>

          <div class="ag-ex-spread">
            <span style="color:#a1a7b3;">제안가 스프레드 <strong style="color:#f3f4f6;">${won(spread)}</strong></span>
            <span style="color:#63d49b;">거래가 ${won(lastTotal)} 기준</span>
          </div>
        </section>

        <section class="ag-card subtle" style="padding:12px;">
          <div class="ag-card-head">
            <strong style="font-size:13px;">최근 체결 목록 (거래가)</strong>
            <span class="ag-chip sm green">확정 거래만 집계</span>
          </div>
          <div style="display:grid;grid-template-columns:52px 1fr 78px 46px;font-size:10px;color:#6f7684;padding:0 2px;">
            <span>시각</span>
            <span>체결 총보상</span>
            <span style="text-align:right;">추가 보상</span>
            <span style="text-align:right;">상태</span>
          </div>
          <div>
            ${m.trades
              .map(
                (t) => `
              <div class="ag-ex-trade-row">
                <span style="color:#8a93a2;">${esc(t.time)}</span>
                <span style="font-weight:700;color:${t.dir === 'up' ? '#63d49b' : '#ff8e92'};">${won(t.total)}</span>
                <span style="text-align:right;color:#d1d5db;">+${won(t.extra)}</span>
                <span style="text-align:right;"><span class="ag-chip sm ${t.tag === '긴급' ? 'red' : 'green'}" style="padding:1px 6px;font-size:10px;">${esc(t.tag)}</span></span>
              </div>
            `
              )
              .join('')}
          </div>
        </section>

        <p class="ag-note">PRD 14절 기준: 시세판의 <strong>거래가</strong>(확정 체결)와 <strong>제안가</strong>(호가창 미체결)는 분리 표시됩니다. 시세 데이터는 store + 목업 조합입니다.</p>
      </div>

      <div class="ag-ex-cta-bar">
        <button type="button" class="ag-ex-cta-btn buy" data-nav="s04">
          <span>대타 구하기</span>
          <small>요청 등록 (#/s04)</small>
        </button>
        <button type="button" class="ag-ex-cta-btn sell" data-nav="s05">
          <span>대타 하기</span>
          <small>가능 시간 등록 (#/s05)</small>
        </button>
      </div>
    `;

    root.querySelectorAll('[data-market]').forEach((btn) => {
      btn.addEventListener('click', () => {
        marketId = btn.dataset.market;
        const nextM = markets.find((x) => x.id === marketId) || markets[0];
        selectedCandleIdx = nextM.candles.length - 1;
        renderUI();
      });
    });

    root.querySelectorAll('[data-chart]').forEach((btn) => {
      btn.addEventListener('click', () => {
        chartMode = btn.dataset.chart;
        renderUI();
      });
    });

    root.querySelectorAll('[data-unit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        bookUnit = btn.dataset.unit;
        renderUI();
      });
    });

    root.querySelectorAll('[data-candle]').forEach((el) => {
      el.addEventListener('click', () => {
        selectedCandleIdx = Number(el.dataset.candle);
        renderUI();
      });
    });

    root.querySelectorAll('[data-ob-side]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const side = btn.dataset.obSide === 'bid' ? '구해요(매수 제시)' : '할게요(매도 희망)';
        toast(`${side} ${btn.dataset.obVal} · ${btn.dataset.obQty}건 호가 선택`);
      });
    });

    root.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => nav(btn.dataset.nav));
    });
  }

  renderUI();
}
