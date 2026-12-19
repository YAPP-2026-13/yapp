// 시연용 데이터를 공개 API로만 채운다 (DB 직접 쓰기 없음, 기존 행 수정·삭제 없음).
//   bun scripts/fill-demo.ts [baseUrl]        기본 http://localhost:4173
// 새 계정은 모두 loginId "demo-*", 비밀번호 demo1234. 다시 돌려도 중복되지 않는다
// (계정은 있으면 로그인, 공고는 사업장+날짜+시작 시간으로, 지원은 myBidId로, 제안은 근무자+사업장+날짜로 확인).
// 기존 시드 계정 데이터는 건드리지 않는다. 예외: 새 근무자가 requester(u1)의 모집 공고에 지원하고,
// 새 요청자가 worker(w5)에게 직접 제안을 보낸다 (시연 계정 화면을 채우려고).

const BASE = (process.argv[2] ?? process.env.BASE_URL ?? "http://localhost:4173").replace(/\/$/, "");
const PASSWORD = "demo1234";
const MAIN_REQUESTER_ID = process.env.MAIN_REQUESTER_ID ?? "u1";
const MAIN_WORKER_ID = process.env.MAIN_WORKER_ID ?? "w5";

type Json = any;
class HttpError extends Error {
  constructor(public status: number, public code: string, msg: string) {
    super(msg);
  }
}

class Client {
  sid = "";
  user: Json = null;
  constructor(public loginId: string) {}

  async call(method: string, path: string, body?: unknown): Promise<Json> {
    const res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: { "content-type": "application/json", ...(this.sid ? { cookie: `sid=${this.sid}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const set = res.headers.getSetCookie?.() ?? [];
    for (const c of set) {
      const m = /^sid=([^;]*)/.exec(c);
      if (m) this.sid = m[1]!;
    }
    const text = await res.text();
    const data = text ? JSON.parse(text) : {};
    if (!res.ok) throw new HttpError(res.status, data?.error?.code ?? "", `${method} ${path} → ${res.status} ${data?.error?.code ?? ""} ${data?.error?.message ?? text}`);
    return data;
  }
  get = (p: string) => this.call("GET", p);
  post = (p: string, b: unknown = {}) => this.call("POST", p, b);
  put = (p: string, b: unknown) => this.call("PUT", p, b);
  patch = (p: string, b: unknown) => this.call("PATCH", p, b);
  get id(): string {
    return this.user.id;
  }
}

const stats = { users: 0, shifts: 0, bids: 0, counters: 0, approvals: 0, deals: 0, offers: 0, messages: 0, skipped: 0 };
const log = (...a: unknown[]) => console.log(...a);
async function tryStep<T>(label: string, fn: () => Promise<T>): Promise<T | undefined> {
  try {
    return await fn();
  } catch (e) {
    log(`  ! ${label}: ${(e as Error).message}`);
    return undefined;
  }
}

// ── 사람들 ──
type Person = { loginId: string; name: string; age: number; birthDate: string; phone: string; character: string };

async function account(p: Person, role: "requester" | "worker"): Promise<Client> {
  const c = new Client(p.loginId);
  try {
    const r = await c.post("/auth/signup", { loginId: p.loginId, password: PASSWORD, name: p.name, age: p.age, birthDate: p.birthDate, phone: p.phone, role });
    c.user = r.user;
    stats.users++;
    await c.patch("/auth/me", { character: p.character });
    log(`+ ${role} ${p.loginId} (${p.name})`);
  } catch (e) {
    if (!(e instanceof HttpError) || e.status !== 409) throw e;
    const r = await c.post("/auth/login", { loginId: p.loginId, password: PASSWORD });
    c.user = r.user;
    log(`= ${role} ${p.loginId} 이미 있음 → 로그인`);
  }
  return c;
}

const REQUESTERS = {
  onggi: { loginId: "demo-onggi", name: "정다은", age: 31, birthDate: "1995-04-12", phone: "010-5101-2201", character: "snowman" },
  haru: { loginId: "demo-haru", name: "문성호", age: 38, birthDate: "1988-09-03", phone: "010-5102-2202", character: "santa" },
  bistro: { loginId: "demo-bistro", name: "서지훈", age: 34, birthDate: "1992-01-27", phone: "010-5103-2203", character: "gingerman" },
  popup: { loginId: "demo-popup", name: "강예린", age: 29, birthDate: "1997-06-30", phone: "010-5104-2204", character: "elf" },
  logis: { loginId: "demo-logis", name: "임태호", age: 42, birthDate: "1984-11-18", phone: "010-5105-2205", character: "reindeer" },
  bakery: { loginId: "demo-bakery", name: "오수빈", age: 36, birthDate: "1990-03-08", phone: "010-5106-2206", character: "penguin" },
  cinema: { loginId: "demo-cinema", name: "한도현", age: 33, birthDate: "1993-12-01", phone: "010-5107-2207", character: "santa" },
} satisfies Record<string, Person>;
type RKey = keyof typeof REQUESTERS;

type Exp = { place: string; role: string; field: string; period: string; duration: string; tasks: string };
type WorkerDef = Person & {
  resume: { fields: string[]; intro: string; documents: string[]; experiences: Exp[] };
  avail: { date: string; startHour: number; endHour: number; minHours: number | null; areas: string[]; distanceKm: number | null; fields: string[]; payType: "hourly" | "total"; minPay: number; workType: "normal" | "standby" | "any"; arrivalMinutes: number | null };
};

const WORKERS: Record<string, WorkerDef> = {
  w01: {
    loginId: "demo-w01", name: "이서윤", age: 23, birthDate: "2003-02-14", phone: "010-6201-3301", character: "reindeer",
    resume: { fields: ["카페", "판매"], intro: "라떼아트 가능해요. 주말 피크 타임 혼자서도 거뜬합니다!", documents: ["보건증"], experiences: [
      { place: "블루보틀 성수", role: "바리스타", field: "카페", period: "2024.03 – 2025.08", duration: "1년 6개월", tasks: "에스프레소 추출, 라떼아트, 오픈 준비" },
      { place: "올리브영 강남역점", role: "판매", field: "판매", period: "2023.06 – 2024.01", duration: "8개월", tasks: "진열, 재고 정리, 계산" },
    ] },
    avail: { date: "2026-12-24", startHour: 8, endHour: 18, minHours: 4, areas: ["연남동", "서교동", "성수동"], distanceKm: 5, fields: ["카페", "판매"], payType: "hourly", minPay: 12000, workType: "any", arrivalMinutes: 30 },
  },
  w02: {
    loginId: "demo-w02", name: "박준호", age: 26, birthDate: "2000-07-21", phone: "010-6202-3302", character: "gingerman",
    resume: { fields: ["음식점"], intro: "주방 보조, 홀 다 됩니다. 칼질 빠릅니다.", documents: ["보건증"], experiences: [
      { place: "을지로 양식당 루이", role: "주방 보조", field: "음식점", period: "2023.01 – 2025.06", duration: "2년 6개월", tasks: "재료 손질, 파스타 보조, 설거지" },
      { place: "홍대 이자카야 하나", role: "홀 서빙", field: "음식점", period: "2022.03 – 2022.12", duration: "10개월", tasks: "주문, 서빙, 마감 정리" },
      { place: "버거 스테이션", role: "크루", field: "음식점", period: "2021.07 – 2022.02", duration: "8개월", tasks: "그릴, 포장" },
    ] },
    avail: { date: "2026-12-24", startHour: 15, endHour: 24, minHours: 4, areas: ["서교동", "연남동"], distanceKm: 3, fields: ["음식점"], payType: "total", minPay: 70000, workType: "normal", arrivalMinutes: 20 },
  },
  w03: {
    loginId: "demo-w03", name: "최하은", age: 21, birthDate: "2005-05-05", phone: "010-6203-3303", character: "elf",
    resume: { fields: ["행사", "판매"], intro: "팝업·페스티벌 스태프 경험 많아요. 목소리 커요 :)", documents: [], experiences: [
      { place: "더현대 서울 팝업", role: "스태프", field: "행사", period: "2025.04 – 2025.10", duration: "6개월", tasks: "대기열 관리, 굿즈 판매, 포토존 안내" },
      { place: "서울재즈페스티벌", role: "현장 스태프", field: "행사", period: "2025.05 – 2025.05", duration: "3일", tasks: "티켓 확인, 안내" },
    ] },
    avail: { date: "2026-12-25", startHour: 9, endHour: 21, minHours: 6, areas: ["잠실동", "성수동"], distanceKm: 10, fields: ["행사", "판매"], payType: "hourly", minPay: 13000, workType: "any", arrivalMinutes: 60 },
  },
  w04: {
    loginId: "demo-w04", name: "김도현", age: 28, birthDate: "1998-10-09", phone: "010-6204-3304", character: "santa",
    resume: { fields: ["판매", "기타"], intro: "편의점 야간 2년. 발주·검수 다 할 줄 알아요.", documents: ["신분증 사본"], experiences: [
      { place: "CU 역삼점", role: "야간 스태프", field: "판매", period: "2023.02 – 2025.02", duration: "2년", tasks: "야간 계산, 물류 검수, 발주" },
      { place: "쿠팡 송파 물류센터", role: "피커", field: "기타", period: "2022.06 – 2022.12", duration: "6개월", tasks: "피킹, 분류" },
    ] },
    avail: { date: "2026-12-24", startHour: 0, endHour: 24, minHours: null, areas: ["역삼동", "잠실동", "성수동"], distanceKm: 15, fields: ["판매", "기타"], payType: "hourly", minPay: 11000, workType: "any", arrivalMinutes: 45 },
  },
  w05: {
    loginId: "demo-w05", name: "윤지아", age: 24, birthDate: "2002-08-17", phone: "010-6205-3305", character: "penguin",
    resume: { fields: ["카페", "판매"], intro: "베이커리 오픈 근무 좋아해요. 새벽 출근 OK!", documents: ["보건증"], experiences: [
      { place: "파리크라상 여의도", role: "판매", field: "판매", period: "2024.01 – 2025.09", duration: "1년 9개월", tasks: "빵 진열, 포장, 계산" },
      { place: "스타벅스 IFC몰", role: "바리스타", field: "카페", period: "2022.09 – 2023.12", duration: "1년 4개월", tasks: "음료 제조, 오픈" },
    ] },
    avail: { date: "2026-12-26", startHour: 5, endHour: 15, minHours: 3, areas: ["여의도동"], distanceKm: 3, fields: ["판매", "카페"], payType: "hourly", minPay: 11500, workType: "normal", arrivalMinutes: null },
  },
  w06: {
    loginId: "demo-w06", name: "정민재", age: 30, birthDate: "1996-01-30", phone: "010-6206-3306", character: "snowman",
    resume: { fields: ["기타", "행사"], intro: "영화관 매점·검표 3년. 야간 근무 익숙합니다.", documents: [], experiences: [
      { place: "CGV 건대입구", role: "매점·검표", field: "기타", period: "2021.03 – 2024.03", duration: "3년", tasks: "매점 판매, 검표, 상영관 청소" },
      { place: "코엑스 전시", role: "전시 스태프", field: "행사", period: "2024.05 – 2024.08", duration: "4개월", tasks: "부스 안내" },
    ] },
    avail: { date: "2026-12-25", startHour: 14, endHour: 24, minHours: 4, areas: ["화양동", "성수동"], distanceKm: 5, fields: ["기타", "행사"], payType: "total", minPay: 60000, workType: "any", arrivalMinutes: 30 },
  },
  w07: {
    loginId: "demo-w07", name: "송유진", age: 22, birthDate: "2004-04-22", phone: "010-6207-3307", character: "reindeer",
    resume: { fields: ["카페"], intro: "대학생이에요. 방학이라 시간 많아요!", documents: [], experiences: [
      { place: "동네 카페 소소", role: "바리스타", field: "카페", period: "2025.07 – 2025.11", duration: "5개월", tasks: "음료 제조, 설거지" },
    ] },
    avail: { date: "2026-12-24", startHour: 10, endHour: 20, minHours: 4, areas: ["연남동", "서교동"], distanceKm: 2, fields: ["카페"], payType: "hourly", minPay: 10320, workType: "any", arrivalMinutes: 60 },
  },
  w08: {
    loginId: "demo-w08", name: "장태윤", age: 27, birthDate: "1999-12-11", phone: "010-6208-3308", character: "gingerman",
    resume: { fields: ["카페", "음식점", "판매"], intro: "어디든 빨리 적응합니다. 성수 근처 거주.", documents: ["보건증", "신분증 사본"], experiences: [
      { place: "어니언 성수", role: "바리스타", field: "카페", period: "2023.05 – 2025.05", duration: "2년", tasks: "음료, 베이커리 진열" },
      { place: "성수 버거집", role: "홀", field: "음식점", period: "2022.01 – 2023.03", duration: "1년 3개월", tasks: "서빙, 포장" },
      { place: "무신사 스탠다드 성수", role: "판매", field: "판매", period: "2021.03 – 2021.12", duration: "10개월", tasks: "피팅룸, 진열" },
    ] },
    avail: { date: "2026-12-25", startHour: 8, endHour: 22, minHours: null, areas: ["성수동", "화양동"], distanceKm: 4, fields: ["카페", "음식점", "판매"], payType: "hourly", minPay: 12500, workType: "any", arrivalMinutes: 20 },
  },
  w09: {
    loginId: "demo-w09", name: "한소희", age: 25, birthDate: "2001-09-09", phone: "010-6209-3309", character: "elf",
    resume: { fields: ["판매", "행사"], intro: "백화점 판매 경험, 응대 자신 있어요.", documents: [], experiences: [
      { place: "롯데월드몰 잡화", role: "판매", field: "판매", period: "2024.02 – 2025.11", duration: "1년 10개월", tasks: "고객 응대, 재고" },
      { place: "크리스마스 마켓", role: "스태프", field: "행사", period: "2025.12 – 2025.12", duration: "2주", tasks: "부스 판매" },
    ] },
    avail: { date: "2026-12-26", startHour: 10, endHour: 22, minHours: 5, areas: ["잠실동", "역삼동"], distanceKm: 8, fields: ["판매", "행사"], payType: "total", minPay: 80000, workType: "normal", arrivalMinutes: null },
  },
  w10: {
    loginId: "demo-w10", name: "오세훈", age: 35, birthDate: "1991-06-06", phone: "010-6210-3310", character: "penguin",
    resume: { fields: ["기타", "음식점"], intro: "물류·주방 베테랑. 체력 하나는 자신 있습니다.", documents: ["신분증 사본"], experiences: [
      { place: "CJ대한통운 곤지암", role: "상하차", field: "기타", period: "2019.01 – 2022.12", duration: "4년", tasks: "상하차, 분류" },
      { place: "여의도 한식당", role: "주방", field: "음식점", period: "2023.01 – 2025.06", duration: "2년 6개월", tasks: "조리 보조, 설거지" },
    ] },
    avail: { date: "2026-12-24", startHour: 18, endHour: 24, minHours: 4, areas: ["성수동", "여의도동", "화양동"], distanceKm: 20, fields: ["기타", "음식점"], payType: "hourly", minPay: 13000, workType: "standby", arrivalMinutes: 30 },
  },
};
type WKey = keyof typeof WORKERS;

// ── 가게 ──
const STORES = {
  onggi: { storeName: "카페 온기 연남점", address: "서울 마포구 동교로 262", region: "연남동", category: "카페", lat: 37.5627, lng: 126.9236 },
  haru: { storeName: "하루마트 강남역점", address: "서울 강남구 강남대로 396", region: "역삼동", category: "판매", lat: 37.4979, lng: 127.0276 },
  bistro: { storeName: "비스트로 모먼트 홍대", address: "서울 마포구 와우산로 94", region: "서교동", category: "음식점", lat: 37.5563, lng: 126.922 },
  popup: { storeName: "윈터원더 팝업 잠실", address: "서울 송파구 올림픽로 300", region: "잠실동", category: "행사", lat: 37.5133, lng: 127.1001 },
  logis: { storeName: "성수 풀필먼트센터", address: "서울 성동구 성수일로 77", region: "성수동", category: "기타", lat: 37.5465, lng: 127.059 },
  bakery: { storeName: "브레드메이트 여의도", address: "서울 영등포구 여의대로 108", region: "여의도동", category: "판매", lat: 37.5219, lng: 126.9245 },
  cinema: { storeName: "시네마하이 건대", address: "서울 광진구 아차산로 272", region: "화양동", category: "기타", lat: 37.5404, lng: 127.0692 },
} as const;

type ShiftDef = {
  key: string;
  r: RKey;
  date: string;
  startTime: string;
  endTime: string;
  breakMinutes: number;
  basePay: number;
  extraPay: number;
  maxExtra?: number;
  negotiable: boolean;
  deadlineH: number;
  tasks: string;
  requiredExperience?: string;
  notes?: string;
};

const OPEN_SHIFTS: ShiftDef[] = [
  { key: "S1", r: "onggi", date: "2026-12-24", startTime: "09:00", endTime: "15:00", breakMinutes: 30, basePay: 62000, extraPay: 25000, maxExtra: 40000, negotiable: true, deadlineH: 30, tasks: "음료 제조, 케이크 포장, 포스 계산", requiredExperience: "카페 3개월 이상", notes: "크리스마스 이브라 정말 바빠요. 앞치마는 매장에 있어요." },
  { key: "S2", r: "onggi", date: "2026-12-25", startTime: "14:00", endTime: "20:00", breakMinutes: 30, basePay: 62000, extraPay: 15000, negotiable: true, deadlineH: 72, tasks: "홀 정리, 음료 제조, 마감 청소" },
  { key: "S3", r: "haru", date: "2026-12-24", startTime: "22:00", endTime: "07:00", breakMinutes: 60, basePay: 92000, extraPay: 30000, maxExtra: 50000, negotiable: true, deadlineH: 7, tasks: "야간 계산, 물류 검수, 진열", requiredExperience: "편의점 6개월 이상", notes: "이브 야간이라 추가 보상 넉넉히 드려요." },
  { key: "S4", r: "haru", date: "2026-12-26", startTime: "07:00", endTime: "13:00", breakMinutes: 0, basePay: 64000, extraPay: 10000, negotiable: false, deadlineH: 100, tasks: "오전 계산, 도시락 진열" },
  { key: "S5", r: "bistro", date: "2026-12-24", startTime: "17:00", endTime: "23:00", breakMinutes: 30, basePay: 60000, extraPay: 40000, maxExtra: 60000, negotiable: true, deadlineH: 6.5, tasks: "홀 서빙, 코스 요리 세팅, 테이블 정리", requiredExperience: "홀 서빙 1년", notes: "이브 디너 코스 만석이에요. 급구!" },
  { key: "S6", r: "bistro", date: "2026-12-25", startTime: "11:00", endTime: "16:00", breakMinutes: 0, basePay: 55000, extraPay: 20000, negotiable: true, deadlineH: 48, tasks: "브런치 서빙, 설거지" },
  { key: "S7", r: "popup", date: "2026-12-24", startTime: "10:00", endTime: "19:00", breakMinutes: 60, basePay: 88000, extraPay: 35000, maxExtra: 55000, negotiable: true, deadlineH: 20, tasks: "대기열 관리, 굿즈 판매, 포토존 안내", notes: "산타 모자 착용 필수 (지급)" },
  { key: "S8", r: "popup", date: "2026-12-25", startTime: "10:00", endTime: "19:00", breakMinutes: 60, basePay: 88000, extraPay: 50000, maxExtra: 70000, negotiable: true, deadlineH: 60, tasks: "굿즈 판매, 재고 보충" },
  { key: "S9", r: "popup", date: "2026-12-26", startTime: "12:00", endTime: "18:00", breakMinutes: 0, basePay: 66000, extraPay: 0, negotiable: false, deadlineH: 110, tasks: "철수 작업, 박스 포장" },
  { key: "S10", r: "logis", date: "2026-12-24", startTime: "21:00", endTime: "06:00", breakMinutes: 60, basePay: 95000, extraPay: 25000, maxExtra: 40000, negotiable: true, deadlineH: 12, tasks: "연말 물량 분류, 상하차", notes: "안전화 지참. 야식 제공." },
  { key: "S11", r: "logis", date: "2026-12-25", startTime: "09:00", endTime: "18:00", breakMinutes: 60, basePay: 85000, extraPay: 15000, negotiable: true, deadlineH: 52, tasks: "피킹, 포장" },
  { key: "S12", r: "bakery", date: "2026-12-24", startTime: "06:00", endTime: "12:00", breakMinutes: 0, basePay: 66000, extraPay: 18000, negotiable: true, deadlineH: 10, tasks: "케이크 픽업 응대, 빵 진열", requiredExperience: "베이커리 판매 경험", notes: "예약 케이크 픽업만 300건이에요!" },
  { key: "S13", r: "bakery", date: "2026-12-26", startTime: "13:00", endTime: "19:00", breakMinutes: 0, basePay: 64000, extraPay: 12000, negotiable: false, deadlineH: 115, tasks: "판매, 포장, 마감" },
  { key: "S14", r: "cinema", date: "2026-12-25", startTime: "18:00", endTime: "24:00", breakMinutes: 30, basePay: 60000, extraPay: 22000, maxExtra: 35000, negotiable: true, deadlineH: 40, tasks: "매점 판매, 검표" },
  { key: "S15", r: "cinema", date: "2026-12-26", startTime: "22:00", endTime: "02:00", breakMinutes: 0, basePay: 46000, extraPay: 20000, negotiable: true, deadlineH: 96, tasks: "심야 상영관 청소, 마감", notes: "심야 영화 끝나고 정리까지예요." },
];

// 거래까지 가는 공고. end: confirmed | completed | no_show | pending(근무자 확정 대기)
type DealDef = ShiftDef & { worker: WKey; bidAmount?: number; counter?: number; loser?: WKey; end: "confirmed" | "completed" | "no_show" | "pending"; chat: [0 | 1, string][] };
const DEAL_SHIFTS: DealDef[] = [
  { key: "D1", r: "onggi", date: "2026-12-26", startTime: "10:00", endTime: "16:00", breakMinutes: 30, basePay: 62000, extraPay: 20000, negotiable: true, deadlineH: 60, tasks: "음료 제조, 포스 계산", worker: "w01", loser: "w07", end: "confirmed", chat: [
    [0, "서윤님 안녕하세요! 카페 온기 정다은입니다. 26일 잘 부탁드려요 :)"],
    [1, "안녕하세요 사장님! 10시까지 가면 될까요?"],
    [0, "9시 50분까지 와 주시면 오픈 준비 같이 해요. 검정 상의만 입고 오세요."],
    [1, "넵 알겠습니다. 주차는 어려울까요?"],
    [0, "근처 공영주차장 이용하시면 돼요. 영수증 주시면 정산해 드릴게요!"],
  ] },
  { key: "D2", r: "bistro", date: "2026-12-25", startTime: "17:00", endTime: "22:00", breakMinutes: 0, basePay: 52000, extraPay: 20000, maxExtra: 35000, negotiable: true, deadlineH: 40, tasks: "홀 서빙, 마감 정리", worker: "w02", bidAmount: 30000, counter: 25000, loser: "w08", end: "confirmed", chat: [
    [0, "준호님, 25일 디너 잘 부탁드립니다. 2만5천으로 맞춰 주셔서 감사해요."],
    [1, "네 감사합니다! 홀 서빙 위주면 될까요?"],
    [0, "네 홀 위주고, 마감 때 테이블 정리만 같이 해 주세요."],
    [1, "알겠습니다. 4시 50분까지 도착할게요."],
  ] },
  { key: "D3", r: "popup", date: "2026-12-24", startTime: "08:00", endTime: "12:00", breakMinutes: 0, basePay: 46000, extraPay: 30000, negotiable: true, deadlineH: 18, tasks: "오픈 세팅, 대기열 안내", worker: "w03", bidAmount: 30000, end: "confirmed", chat: [
    [0, "하은님 반가워요! 이브 오전 오픈 세팅이에요. 산타 모자 드릴게요 🎅"],
    [1, "와 좋아요! 7시 50분까지 갈게요."],
    [1, "혹시 출입구가 어디인가요?"],
    [0, "올림픽로 쪽 B2 직원 출입구로 오시면 돼요. 도착하면 채팅 주세요!"],
  ] },
  { key: "D4", r: "haru", date: "2026-12-19", startTime: "08:00", endTime: "14:00", breakMinutes: 0, basePay: 64000, extraPay: 10000, negotiable: true, deadlineH: 9, tasks: "오전 계산, 진열", worker: "w04", end: "completed", chat: [
    [0, "도현님 오늘 정말 수고 많으셨어요!"],
    [1, "감사합니다 사장님. 다음에도 불러 주세요 🙂"],
  ] },
  { key: "D5", r: "bakery", date: "2026-12-19", startTime: "06:00", endTime: "11:00", breakMinutes: 0, basePay: 55000, extraPay: 15000, negotiable: true, deadlineH: 9, tasks: "빵 진열, 계산", worker: "w05", loser: "w09", end: "completed", chat: [
    [1, "사장님 오늘 진열 끝내고 퇴근했습니다!"],
    [0, "깔끔하게 해 주셨네요. 감사해요 지아님!"],
  ] },
  { key: "D6", r: "cinema", date: "2026-12-19", startTime: "09:00", endTime: "15:00", breakMinutes: 30, basePay: 58000, extraPay: 20000, negotiable: true, deadlineH: 9, tasks: "매점 판매, 검표", worker: "w06", bidAmount: 25000, end: "completed", chat: [
    [0, "민재님 오늘 매점 매출 역대급이었어요. 고생하셨습니다!"],
    [1, "재밌었어요 ㅎㅎ 감사합니다."],
  ] },
  { key: "D7", r: "logis", date: "2026-12-19", startTime: "07:00", endTime: "13:00", breakMinutes: 0, basePay: 64000, extraPay: 15000, negotiable: true, deadlineH: 9, tasks: "분류, 상하차", worker: "w07", end: "no_show", chat: [
    [0, "유진님 7시 시작인데 아직 안 보이시네요. 오고 계신가요?"],
    [0, "연락이 안 돼서 노쇼로 처리할게요."],
  ] },
  { key: "D8", r: "bakery", date: "2026-12-25", startTime: "07:00", endTime: "12:00", breakMinutes: 0, basePay: 55000, extraPay: 18000, negotiable: true, deadlineH: 30, tasks: "케이크 픽업 응대", worker: "w10", end: "pending", chat: [] },
];

const hoursFromNow = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

async function ensureShift(rc: Client, d: ShiftDef): Promise<{ shift: Json; created: boolean }> {
  const store = STORES[d.r];
  const mine: Json[] = (await rc.get("/shifts?mine=true")).shifts;
  const found = mine.find((s) => s.storeName === store.storeName && s.date === d.date && s.startTime === d.startTime);
  if (found) {
    stats.skipped++;
    return { shift: found, created: false };
  }
  const { deadlineH } = d;
  const body: Json = {
    ...store,
    date: d.date,
    startTime: d.startTime,
    endTime: d.endTime,
    breakMinutes: d.breakMinutes,
    tasks: d.tasks,
    requiredExperience: d.requiredExperience ?? null,
    basePay: d.basePay,
    extraPay: d.extraPay,
    maxExtra: d.maxExtra ?? null,
    negotiable: d.negotiable,
    auctionDeadline: hoursFromNow(deadlineH),
    confirmBy: hoursFromNow(deadlineH + 6),
    notes: d.notes ?? null,
  };
  const r = await rc.post("/shifts", body);
  stats.shifts++;
  log(`+ shift ${d.key} ${store.storeName} ${d.date} ${d.startTime}-${d.endTime} (${r.shift.id})`);
  return { shift: r.shift, created: true };
}

/** 지원 (이미 지원했으면 그 지원을 돌려준다) */
async function ensureBid(wc: Client, shiftId: string, amount: number | undefined, message: string): Promise<{ bid: Json; created: boolean } | undefined> {
  const s = (await wc.get(`/shifts/${shiftId}`)).shift;
  if (s.myBidId) return { bid: (await wc.get(`/bids/${s.myBidId}`)).bid, created: false };
  return tryStep(`bid ${wc.loginId} → ${shiftId}`, async () => {
    const r = await wc.post(`/shifts/${shiftId}/bids`, { ...(amount !== undefined ? { amount } : {}), message });
    stats.bids++;
    return { bid: r.bid, created: true };
  });
}

async function approve(rc: Client, shiftId: string, bidIds: string[]) {
  if (!bidIds.length) return;
  const link = (await rc.post(`/shifts/${shiftId}/approval-link`, {})).link;
  const anon = new Client("owner");
  await anon.post(`/approvals/${link.token}/decisions`, { approve: bidIds, reject: [] });
  stats.approvals += bidIds.length;
}

async function chatIn(roomId: string, rc: Client, wc: Client, lines: [0 | 1, string][]) {
  if (!roomId || !lines.length) return;
  const existing = await rc.get(`/chat/rooms/${roomId}/messages?limit=1`);
  if (existing.messages.length) return;
  for (const [who, body] of lines) {
    await (who === 0 ? rc : wc).post(`/chat/rooms/${roomId}/messages`, { body });
    stats.messages++;
  }
}

const MESSAGES = [
  "근처 살아서 바로 갈 수 있어요!",
  "비슷한 매장 경험 있습니다. 잘 부탁드려요.",
  "크리스마스에도 성실하게 일하겠습니다 🎄",
  "시간 딱 맞아요. 지원합니다!",
  "경력 있어요. 첫 근무라도 금방 적응합니다.",
  "일찍 도착해서 준비할게요.",
];

async function main() {
  log(`대상: ${BASE}`);
  await new Client("health").get("/health");

  // 1) 계정
  const R = {} as Record<RKey, Client>;
  for (const [k, p] of Object.entries(REQUESTERS)) R[k as RKey] = await account(p, "requester");
  const W = {} as Record<WKey, Client>;
  for (const [k, p] of Object.entries(WORKERS)) {
    const c = await account(p, "worker");
    W[k] = c;
    // 이력서·가능 시간은 PUT(덮어쓰기)이라 다시 돌려도 같다 — 새 demo 계정 것만
    const { fields, intro, documents, experiences } = p.resume;
    await c.put("/resumes/me", { name: p.name, fields, intro, documents, experiences });
    await c.put("/availability/me", { ...p.avail, isPublic: true });
  }

  // 2) 모집 중 공고 + 지원·협상
  const wkeys = Object.keys(WORKERS) as WKey[];
  let rot = 0;
  for (const d of OPEN_SHIFTS) {
    const rc = R[d.r];
    const { shift, created } = await ensureShift(rc, d);
    if (!created || shift.status !== "open") continue;
    // 공고마다 1~5명 (S9·S13 같은 비협상 공고는 적게)
    const n = d.negotiable ? 2 + ((rot * 7) % 4) : 1 + (rot % 2);
    const bidIds: string[] = [];
    for (let i = 0; i < n; i++) {
      const wk = wkeys[(rot * 3 + i * 4) % wkeys.length]!;
      const ups = [0, 5000, 10000, 3000, 15000];
      const up = d.negotiable ? ups[(rot + i) % ups.length]! : 0;
      const amount = up === 0 ? undefined : Math.min(d.extraPay + up, (d.maxExtra ?? d.extraPay + up) + 5000);
      const r = await ensureBid(W[wk], shift.id, amount, MESSAGES[(rot + i) % MESSAGES.length]!);
      if (!r?.created) continue;
      bidIds.push(r.bid.id);
      // 협상: 높게 부른 지원 중 일부에 요청자가 다시 제안, 그 중 일부는 근무자가 수락·재제안
      if (amount !== undefined && d.negotiable && (rot + i) % 2 === 0) {
        const counter = d.extraPay + Math.round(up / 2 / 1000) * 1000;
        const ok = await tryStep("counter", () => rc.post(`/bids/${r.bid.id}/offers`, { amount: counter, reason: "조금만 맞춰 주실 수 있을까요?" }));
        if (ok) {
          stats.counters++;
          const step = (rot + i) % 3;
          if (step === 0) await tryStep("worker accept", () => W[wk].post(`/bids/${r.bid.id}/accept`));
          else if (step === 1) {
            await tryStep("worker counter", () => W[wk].post(`/bids/${r.bid.id}/offers`, { amount: counter + 2000, reason: "이브라 조금만 더 부탁드려요!" }));
            stats.counters++;
          }
          // step 2: 근무자 답 대기
        }
      }
    }
    // 절반 정도 공고는 사장님 승인 일부 완료
    if (rot % 2 === 0 && bidIds.length) await tryStep("approve", () => approve(rc, shift.id, bidIds.slice(0, Math.ceil(bidIds.length / 2))));
    rot++;
  }

  // 3) requester(u1)의 모집 중 공고에 새 근무자 몇 명 지원
  const open: Json[] = (await R.onggi.get("/shifts?status=open")).shifts;
  const mainOpen = open.filter((s) => (s.requesterId ?? s.requester?.id) === MAIN_REQUESTER_ID);
  for (const s of mainOpen) {
    const picks: [WKey, number | undefined, string][] = [
      ["w01", undefined, "성수 카페 경험 있어요. 바로 투입 가능합니다!"],
      ["w08", s.negotiable ? s.extraPay + 5000 : undefined, "근처 살아요. 조금만 더 챙겨 주시면 오래 일할게요 :)"],
      ["w07", s.negotiable ? s.extraPay + 10000 : undefined, "주말 카페 근무 경험 있습니다."],
    ];
    for (const [wk, amt, msg] of picks) await ensureBid(W[wk], s.id, amt, msg);
  }

  // 4) 거래까지 가는 공고
  for (const d of DEAL_SHIFTS) {
    const rc = R[d.r];
    const wc = W[d.worker];
    const { shift } = await ensureShift(rc, d);
    if (shift.status !== "open") {
      // 이미 진행한 거래: 채팅만 비어 있으면 채운다
      const prev = ((await rc.get("/deals")).deals as Json[]).find((x) => x.shiftId === shift.id);
      if (prev?.chatRoomId) await chatIn(prev.chatRoomId, rc, wc, d.chat);
      continue;
    }
    if (d.loser) await ensureBid(W[d.loser], shift.id, undefined, "시간 맞으면 불러 주세요!");
    const b = await ensureBid(wc, shift.id, d.bidAmount, "꼭 하고 싶어요. 잘 부탁드립니다!");
    if (!b) continue;
    let bid = b.bid;
    if (d.counter !== undefined && bid.pendingOffer?.fromRole === "worker") {
      await rc.post(`/bids/${bid.id}/offers`, { amount: d.counter, reason: "디너 피크 전 1시간은 준비 시간이라 이 정도로 부탁드려요." });
      await wc.post(`/bids/${bid.id}/accept`);
      stats.counters++;
    }
    await approve(rc, shift.id, [bid.id]);
    const deal = (await rc.post(`/shifts/${shift.id}/select`, { bidId: bid.id })).deal;
    stats.deals++;
    await rc.post(`/deals/${deal.id}/confirm`);
    if (d.end === "pending") {
      log(`+ deal ${d.key} pending (${deal.id})`);
      continue;
    }
    const confirmed = (await wc.post(`/deals/${deal.id}/confirm`)).deal;
    await chatIn(confirmed.chatRoomId, rc, wc, d.chat);
    if (d.end === "completed") await rc.post(`/deals/${deal.id}/complete`);
    if (d.end === "no_show") await rc.post(`/deals/${deal.id}/no-show`);
    log(`+ deal ${d.key} ${d.end} (${deal.id}) room ${confirmed.chatRoomId}`);
  }

  // 5) 직접 제안
  const offers: { from: RKey; to: string; toClient?: Client; storeName: string; date: string; startTime: string; endTime: string; basePay: number; extraPay: number; tasks: string; message: string; accept?: boolean; chat?: [0 | 1, string][] }[] = [
    { from: "onggi", to: W.w08.id, toClient: W.w08, storeName: "카페 온기 연남점", date: "2026-12-24", startTime: "16:00", endTime: "21:00", basePay: 55000, extraPay: 20000, tasks: "케이크 픽업 응대, 음료 제조", message: "이력서 보고 연락드려요. 이브 저녁 가능하실까요?", accept: true, chat: [
      [0, "제안 수락해 주셔서 감사해요 태윤님!"],
      [1, "저야말로요. 4시 전에 도착할게요."],
      [0, "케이크 픽업이 많아서 정신없을 거예요 ㅎㅎ 화이팅!"],
    ] },
    { from: "bakery", to: W.w09.id, toClient: W.w09, storeName: "브레드메이트 여의도", date: "2026-12-26", startTime: "10:00", endTime: "16:00", basePay: 64000, extraPay: 10000, tasks: "판매, 포장", message: "판매 경험이 좋아 보여서 제안드려요." },
    { from: "popup", to: MAIN_WORKER_ID, storeName: "윈터원더 팝업 잠실", date: "2026-12-26", startTime: "11:00", endTime: "17:00", basePay: 66000, extraPay: 25000, tasks: "굿즈 판매, 포토존 안내", message: "하린님 웃으면서 일하신다는 소개 보고 연락드려요! 26일 팝업 어떠세요?" },
    { from: "bistro", to: MAIN_WORKER_ID, storeName: "비스트로 모먼트 홍대", date: "2026-12-26", startTime: "17:00", endTime: "22:00", basePay: 52000, extraPay: 30000, tasks: "홀 서빙", message: "바쁜 매장 경험 많으시다고 해서요. 디너 타임 부탁드려도 될까요?" },
  ];
  for (const o of offers) {
    const rc = R[o.from];
    const sent: Json[] = (await rc.get("/offers")).offers;
    let offer = sent.find((x) => x.workerId === o.to && x.storeName === o.storeName && x.date === o.date);
    if (offer) stats.skipped++;
    else {
      const r = await tryStep(`offer ${o.from} → ${o.to}`, () =>
        rc.post("/offers", { workerId: o.to, storeName: o.storeName, date: o.date, startTime: o.startTime, endTime: o.endTime, basePay: o.basePay, extraPay: o.extraPay, tasks: o.tasks, message: o.message }),
      );
      if (!r) continue;
      offer = r.offer;
      stats.offers++;
      log(`+ offer ${o.storeName} → ${o.to}`);
    }
    if (!o.accept || !o.toClient) continue;
    if (offer.status === "pending") {
      await o.toClient.post(`/offers/${offer.id}/accept`);
      stats.deals++;
    }
    const deal = ((await o.toClient.get("/deals")).deals as Json[]).find((x) => x.offerId === offer.id);
    if (deal?.chatRoomId && o.chat) await chatIn(deal.chatRoomId, rc, o.toClient, o.chat);
  }

  log("\n완료:", JSON.stringify(stats));
}

await main();
