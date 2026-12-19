// SOLO EXCHANGE — AI Helper Module (mock rule-based now, /api/ai/* ready later)
// All methods return a Promise and include source: 'AI 추천(시뮬레이션)'.

const MIN_WAGE = 10320; // 2026년 최저시급
const AI_SOURCE = 'AI 추천(시뮬레이션)';

function delayMs() {
  return 400 + Math.floor(Math.random() * 400); // 0.4 ~ 0.8s thinking feel
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callApi(endpoint, payload) {
  const res = await fetch(`/api/ai/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`AI API error (${res.status})`);
  }
  const data = await res.json();
  return data && typeof data === 'object' ? { source: 'AI 추천(API)', ...data } : data;
}

function parseHour(str, fallback = 18) {
  const m = String(str || '').match(/(\d{1,2})(?::(\d{2}))?/);
  if (!m) return fallback;
  return Number(m[1]) + (Number(m[2] || 0) / 60);
}

function fmtTime(hourNum) {
  const wrapped = ((Math.round(hourNum * 2) / 2) % 24 + 24) % 24;
  const hh = Math.floor(wrapped);
  const mm = Math.round((wrapped - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function calcDurationHours(start, end, breakMin = 0) {
  const s = parseHour(start, 18);
  const e = parseHour(end, 22);
  let diff = e - s;
  if (diff <= 0) diff += 24;
  return Math.max(0.5, diff - (Number(breakMin) || 0) / 60);
}

function roundTo1000(n) {
  return Math.max(0, Math.round(n / 1000) * 1000);
}

function detectCategory(text) {
  const s = String(text || '');
  if (/카페|커피|바리스타|음료|디저트/.test(s)) return '카페';
  if (/음식점|식당|고기|버거|주방|홀|서빙|설거지|레스토랑|술집|포차/.test(s)) return '음식점';
  if (/편의점|세븐|CU|GS|이마트24/i.test(s)) return '편의점';
  if (/행사|팝업|마켓|스태프|페스티벌|안내/.test(s)) return '행사';
  if (/판매|매장|의류|백화점|포장|캐셔|계산|베이커리/.test(s)) return '판매';
  return '카페';
}

const REGIONS = ['마포', '홍대', '연남', '성수', '건대', '강남', '역삼', '잠실', '송파', '명동', '을지로', '여의도', '신촌', '용산', '이태원'];

function detectRegion(text) {
  const s = String(text || '');
  for (const r of REGIONS) {
    if (s.includes(r)) return r;
  }
  return '';
}

function mockDraftPost(rawText) {
  const text = String(rawText || '').trim();
  const category = detectCategory(text);
  const region = detectRegion(text) || '성수';

  // Date detection
  let date = '2026-12-25';
  if (/24일|12\/24|이브/.test(text)) date = '2026-12-24';
  else if (/25일|12\/25|당일|크리스마스/.test(text)) date = '2026-12-25';

  // Time range detection (e.g. "6시~10시", "18:00-22:00", "오후 2시~6시")
  let startH = 18;
  let endH = 22;
  const rangeMatch = text.match(/(오전|오후)?\s*(\d{1,2})\s*(?:시|:(\d{2}))?\s*[~\-–—]\s*(오전|오후)?\s*(\d{1,2})\s*(?:시|:(\d{2}))?/);
  if (rangeMatch) {
    const [, sAmpm, sHStr, sMStr, eAmpm, eHStr, eMStr] = rangeMatch;
    let sH = Number(sHStr);
    let eH = Number(eHStr);
    const sM = Number(sMStr || 0);
    const eM = Number(eMStr || 0);
    const eveningHint = /마감|저녁|야간|밤|피크/.test(text);

    if (sAmpm === '오후' && sH < 12) sH += 12;
    else if (!sAmpm && sH >= 1 && sH <= 11 && (eveningHint || eH >= 18 || sH >= 5)) sH += 12;

    if (eAmpm === '오후' && eH < 12) eH += 12;
    else if (!eAmpm && eH >= 1 && eH <= 11 && (sH >= 12 || eveningHint)) eH += 12;

    if (eH <= sH && eH <= 12) eH += 12;
    startH = sH + sM / 60;
    endH = eH + eM / 60;
  } else if (/오픈|아침|오전/.test(text)) {
    startH = 9;
    endH = 13;
  } else if (/낮|점심/.test(text)) {
    startH = 12;
    endH = 16;
  }

  const start = fmtTime(startH);
  const end = fmtTime(endH);
  const grossHours = calcDurationHours(start, end, 0);
  const breakMin = grossHours >= 8 ? 60 : grossHours >= 4 ? 30 : 0;
  const paidHours = Math.max(0.5, grossHours - breakMin / 60);

  // Hourly wage detection
  let hourly = 12000;
  const wageMatch = text.match(/(?:시급\s*)?(\d{1,2}[,.]?\d{3})\s*원?/);
  if (wageMatch) {
    const parsed = Number(wageMatch[1].replace(/[,.]/g, ''));
    if (Number.isFinite(parsed) && parsed >= 5000 && parsed <= 100000) {
      hourly = Math.max(MIN_WAGE, parsed);
    }
  }
  const basePay = roundTo1000(paidHours * hourly);

  // Extra pay suggestion based on Eve / evening / category
  let extra = 20000;
  if (date === '2026-12-24' && startH >= 17) extra += 10000;
  if (date === '2026-12-25' && startH >= 17) extra += 8000;
  if (category === '음식점' || category === '행사') extra += 5000;
  if (endH >= 22) extra += 5000;
  const extraPay = roundTo1000(extra);

  // Tasks summary
  const taskBits = [];
  if (/마감/.test(text)) taskBits.push('마감 정리·청소');
  if (/오픈/.test(text)) taskBits.push('오픈 준비·셋업');
  if (/바리스타|음료|커피/.test(text)) taskBits.push('음료 제조');
  if (/홀|서빙/.test(text)) taskBits.push('홀 서빙·테이블 정리');
  if (/주방|설거지/.test(text)) taskBits.push('주방 보조·설거지');
  if (/포장|계산|캐셔/.test(text)) taskBits.push('계산·포장 응대');
  if (taskBits.length === 0) {
    taskBits.push(category === '카페' ? '음료 제조·매장 응대' : category === '음식점' ? '홀 서빙·마감 보조' : '고객 응대·매장 관리');
  }

  const shopLabelMap = {
    카페: `${region} 크리스마스 카페`,
    음식점: `${region} 연말 다이닝`,
    편의점: `${region} 24시 편의점`,
    행사: `${region} 윈터 팝업스토어`,
    판매: `${region} 기프트 샵`,
  };

  return {
    shop: shopLabelMap[category] || `${region} ${category} 매장`,
    address: `서울 ${region} 일대 (상세 주소 확정 후 안내)`,
    category,
    date,
    start,
    end,
    breakMin,
    tasks: taskBits.join(' · '),
    basePay,
    extraPay,
    notes: text ? `입력 문구 기반 자동 작성: "${text}"` : '복장 자유, 앞치마 제공',
    source: AI_SOURCE,
  };
}

function mockSuggestExtra(request = {}) {
  const category = request.category || detectCategory(request.task || request.tasks || '');
  const start = request.start || '18:00';
  const end = request.end || '22:00';
  const date = String(request.date || '2026-12-25');
  const startH = parseHour(start, 18);
  const endH = parseHour(end, 22);
  const hours = calcDurationHours(start, end, request.breakMin || 0);
  const isEve = date.includes('12-24');
  const isXmas = date.includes('12-25');
  const isNight = endH >= 22 || endH < startH || startH >= 20;
  const isEvening = startH >= 17 || endH >= 21;

  // Same-day / urgent detection
  let isUrgent = Boolean(request.urgent || request.priorityPreContract || request.respondMin);
  if (request.deadline) {
    const msLeft = new Date(request.deadline).getTime() - Date.now();
    if (Number.isFinite(msLeft) && msLeft < 18 * 3600 * 1000) isUrgent = true;
  }

  let amount = 18000;
  const reasons = [];

  if (category === '음식점' || category === '주방보조') {
    amount += 6000;
    reasons.push('피크 강도가 높은 음식점·주방(+6,000원)');
  } else if (category === '행사') {
    amount += 5000;
    reasons.push('연말 행사·팝업 인력 경쟁(+5,000원)');
  } else if (category === '카페') {
    amount += 3000;
    reasons.push('크리스마스 카페 수요 증가(+3,000원)');
  }

  if (isEve && isEvening) {
    amount += 12000;
    reasons.push('크리스마스 이브 저녁 피크 가산(+12,000원)');
  } else if (isXmas && isEvening) {
    amount += 9000;
    reasons.push('크리스마스 당일 저녁 가산(+9,000원)');
  } else if (isXmas) {
    amount += 5000;
    reasons.push('크리스마스 당일 휴일 가산(+5,000원)');
  }

  if (isNight) {
    amount += 6000;
    reasons.push('야간·마감 시간대 포함(+6,000원)');
  }

  if (isUrgent) {
    amount += 8000;
    reasons.push('긴급 호출·마감 임박 가산(+8,000원)');
  }

  if (hours >= 6) {
    amount += 5000;
    reasons.push(`장시간 근무(${hours.toFixed(1)}h) 보정(+5,000원)`);
  }

  amount = roundTo1000(amount);
  const low = roundTo1000(amount * 0.85);
  const high = roundTo1000(amount * 1.25);
  const currentExtra = Number(request.urgentExtra ?? request.extraPay ?? amount);
  const fillChance = Math.max(
    42,
    Math.min(97, Math.round(78 + ((currentExtra - amount) / Math.max(1000, amount)) * 35))
  );

  return {
    amount,
    low,
    high,
    fillChance,
    reason: reasons.length ? reasons.join(', ') : '기본 크리스마스 시세 기준 산출',
    source: AI_SOURCE,
  };
}

function mockMatchScore(request = {}, worker = {}) {
  let score = 0;
  const reasons = [];

  // 1. Category (30 pts)
  const reqCat = request.category || detectCategory(request.tasks || request.task || '');
  const wCats = Array.isArray(worker.categories) ? worker.categories : [];
  if (reqCat && wCats.includes(reqCat)) {
    score += 30;
    reasons.push(`${reqCat} 업종 경험 일치`);
  } else if (wCats.length > 0) {
    score += 12;
    reasons.push(`유사 서비스업(${wCats[0]}) 경험 보유`);
  } else {
    score += 10;
  }

  // 2. Region / distance (22 pts)
  const reqLoc = String(request.address || request.region || request.location || '');
  const wReg = String(worker.region || '');
  if (wReg && reqLoc.includes(wReg.replace(/구$/, ''))) {
    score += 22;
    reasons.push(`${wReg} 인근 근거리 이동 가능`);
  } else if (Number(worker.radiusKm) >= 5) {
    score += 15;
    reasons.push(`이동 반경 ${worker.radiusKm}km 커버`);
  } else {
    score += 10;
  }

  // 3. Time overlap (20 pts)
  const reqDate = String(request.date || '2026-12-25').slice(0, 10);
  const startH = Math.floor(parseHour(request.start, 18));
  const endH = Math.ceil(parseHour(request.end, 22));
  const slots = Array.isArray(worker.slots) ? worker.slots : [];
  if (slots.length > 0) {
    let hit = 0;
    const total = Math.max(1, endH - startH);
    for (let h = startH; h < endH; h++) {
      const key = `${reqDate}T${String(h % 24).padStart(2, '0')}`;
      if (slots.some((sl) => String(sl).startsWith(key))) hit += 1;
    }
    const ratio = hit / total;
    score += Math.round(ratio * 20);
    if (ratio >= 0.75) reasons.push('요청 시간대 대부분 일치');
    else if (ratio > 0) reasons.push('요청 시간대 일부 겹침');
  } else {
    score += 12;
  }

  // 4. Wage compatibility (15 pts)
  const hrs = calcDurationHours(request.start || '18:00', request.end || '22:00', request.breakMin || 0);
  const effHourly =
    hrs > 0
      ? ((Number(request.basePay) || 0) + (Number(request.extraPay) || 0)) / hrs
      : MIN_WAGE;
  const minHourly = Number(worker.minHourly) || MIN_WAGE;
  if (effHourly >= minHourly) {
    score += 15;
    reasons.push('희망 최소 시급 충족');
  } else if (effHourly >= minHourly * 0.9) {
    score += 9;
    reasons.push('협상 가능 시급 범위');
  } else {
    score += 4;
  }

  // 5. Experience / trust (13 pts)
  const exp = Number(worker.expYears) || 0;
  const trust = Number(worker.trust) || 4.5;
  const expPts = Math.min(7, Math.round(exp * 3.5));
  const trustPts = trust >= 4.7 ? 6 : trust >= 4.3 ? 4 : 2;
  score += expPts + trustPts;
  if (exp >= 1) reasons.push(`관련 경력 ${exp}년 · 신뢰도 ${trust}`);

  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    reasons: reasons.slice(0, 4),
    source: AI_SOURCE,
  };
}

function mockSuggestStandby(standby = {}) {
  const region = String(standby.region || '성수·건대');
  const arriveMin = Number(standby.arriveMin) || 30;
  const maxHours = Number(standby.maxHours) || 4;
  const cats = Array.isArray(standby.categories) ? standby.categories : ['카페'];
  const startStr = String(standby.start || '2026-12-25T12:00');
  const endStr = String(standby.end || '2026-12-25T20:00');
  const spanHours = calcDurationHours(
    startStr.includes('T') ? startStr.split('T')[1] : startStr,
    endStr.includes('T') ? endStr.split('T')[1] : endStr,
    0
  );

  let standbyPay = 18000;
  let hourly = 12500;
  const reasons = [];

  if (arriveMin <= 15) {
    standbyPay += 12000;
    hourly += 1500;
    reasons.push('15분 초고속 도착 프리미엄');
  } else if (arriveMin <= 30) {
    standbyPay += 6000;
    hourly += 800;
    reasons.push('30분 이내 도착 권장 시세');
  }

  if (/강남|성수|홍대|마포|명동|잠실/.test(region)) {
    standbyPay += 5000;
    hourly += 500;
    reasons.push(`${region} 핫플레이스 수요 반영`);
  }

  if (cats.includes('음식점') || cats.includes('행사')) {
    hourly += 700;
    reasons.push('피크 업종(음식점·행사) 시급 보정');
  }

  if (spanHours >= 6) {
    standbyPay += 5000;
    reasons.push(`${Math.round(spanHours)}시간 장기 대기 보상 가산`);
  }

  if (maxHours >= 6) {
    standbyPay += 2000;
  }

  return {
    standbyPay: roundTo1000(standbyPay),
    hourly: Math.max(MIN_WAGE, Math.round(hourly / 100) * 100),
    reason: reasons.length ? reasons.join(' · ') : '크리스마스 표준 대기 시세 기준',
    source: AI_SOURCE,
  };
}

export const ai = {
  mode: 'mock', // 'mock' | 'api'

  async draftPost(text) {
    if (this.mode === 'api') return callApi('draftPost', { text });
    await wait(delayMs());
    return mockDraftPost(text);
  },

  async suggestExtra(request) {
    if (this.mode === 'api') return callApi('suggestExtra', { request });
    await wait(delayMs());
    return mockSuggestExtra(request);
  },

  async matchScore(request, worker) {
    if (this.mode === 'api') return callApi('matchScore', { request, worker });
    await wait(delayMs());
    return mockMatchScore(request, worker);
  },

  async suggestStandby(standby) {
    if (this.mode === 'api') return callApi('suggestStandby', { standby });
    await wait(delayMs());
    return mockSuggestStandby(standby);
  },
};
