-- SOLO EXCHANGE SQLite 스키마 (node:sqlite DatabaseSync). server/db.js 가 시작할 때 실행한다.
-- 열 이름은 public/js/store.js 상태 모양과 같은 camelCase 로 맞춘다.
-- 검증에 쓰는 값만 열로 두고, 화면이 덧붙이는 나머지 칸은 각 표의 extra(JSON)에 그대로 담는다.
-- 상태(status)에는 CHECK 를 걸지 않는다 (화면이 '대기 계약 확정' 같은 한국어 상태도 쓴다).
-- workerId 에는 외래 키를 걸지 않는다 (지원서 a7·제안 o1 은 근무자 표에 없는 u1 을 쓴다).
-- 시각은 'YYYY-MM-DDTHH:MM' 글자, 배열은 JSON 글자, 불리언은 0/1, ownerApproved 는 NULL/1/0.

-- 사용자 (한 계정에서 역할을 바꾸지만, 대표 역할을 적어 둔다)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'requester',   -- requester | worker | owner
  region TEXT,
  radiusKm REAL,
  categories TEXT,                          -- JSON 배열
  expYears REAL,
  certs TEXT,                               -- JSON 배열
  trust REAL,
  intro TEXT,
  shop TEXT,                                -- 사업주면 대표 매장 이름
  extra TEXT
);

-- 사업장
CREATE TABLE IF NOT EXISTS shops (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  address TEXT,
  region TEXT,
  category TEXT,
  ownerId TEXT,
  extra TEXT
);

-- 대타 요청 (PRD 4.3 + 경매 필드)
CREATE TABLE IF NOT EXISTS requests (
  id TEXT PRIMARY KEY,
  shopId TEXT,
  shop TEXT NOT NULL,
  address TEXT NOT NULL,
  region TEXT,
  distanceKm REAL,
  category TEXT NOT NULL,
  date TEXT NOT NULL,                       -- 'YYYY-MM-DD' (기본 12-25)
  "start" TEXT NOT NULL,                    -- 'HH:MM'
  "end" TEXT NOT NULL,                      -- 'HH:MM' (start 보다 이르면 다음 날)
  breakMin INTEGER NOT NULL DEFAULT 0,
  tasks TEXT NOT NULL,
  needExp TEXT,
  basePay INTEGER NOT NULL,                 -- 사업주 지급 기본 급여 (최저임금 × 근무시간 이상)
  extraPay INTEGER NOT NULL DEFAULT 0,      -- 요청자가 처음 내건 추가 보상
  maxExtra INTEGER,                         -- 요청자가 낼 수 있는 추가 보상 상한 (역제안·최종 선택에 적용)
  negotiable INTEGER NOT NULL DEFAULT 1,
  deadline TEXT NOT NULL,                   -- 모집(제안) 마감: 지나면 새 지원·보상 변경 금지
  confirmBy TEXT,                           -- 확정 기한: 지나도록 확정 안 되면 만료(expired)
  instantConfirm INTEGER,                   -- 조기 확정 허용 (저장만, 정책 미확정)
  notes TEXT,
  urgent INTEGER,
  status TEXT NOT NULL DEFAULT 'recruiting',-- PRD 7절 단계 키 (store.js DEAL_STEPS) | canceled | expired
  ownerToken TEXT NOT NULL UNIQUE,          -- 사업주 승인 링크 토큰 (요청자·사업주에게만 내보냄)
  ownerCode TEXT NOT NULL DEFAULT '1225',   -- 간편 인증 코드 (데모)
  requesterId TEXT NOT NULL,
  requesterName TEXT,
  createdAt TEXT,
  sharedAt TEXT,
  ord REAL,                                 -- 목록 순서 (시드 = 0,1,2…, 새 요청 = 음수라 맨 앞)
  extra TEXT
);

-- 지원·입찰 (비공개: 그 요청의 요청자·사업주와 지원한 본인만 본다)
CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  requestId TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  workerId TEXT NOT NULL,
  proposedExtra INTEGER NOT NULL DEFAULT 0, -- 근무자 희망 추가 보상 (마지막 제안)
  counterExtra INTEGER,                     -- 요청자 역제안 (근무자가 받기 전까지 응답 대기)
  agreedExtra INTEGER,                      -- 양쪽이 합의한 추가 보상 (store.extraOf 가 먼저 쓰는 값)
  message TEXT,
  ownerApproved INTEGER,                    -- NULL 대기 | 1 승인 | 0 거절
  selected INTEGER NOT NULL DEFAULT 0,
  agreed INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'active',     -- active | won | lost | closed_overlap
  createdAt TEXT,
  updatedAt TEXT,
  extra TEXT,
  UNIQUE (requestId, workerId)
);

-- 협상(호가) 내역: by=requester 매수 쪽 제시, by=worker 매도 쪽 희망. 비공개.
-- store.negotiationOf(app) 의 history 항목 { by, kind, amount, reason, at } 과 같다.
CREATE TABLE IF NOT EXISTS negotiations (
  id TEXT PRIMARY KEY,
  requestId TEXT NOT NULL,
  applicationId TEXT NOT NULL,
  fromRole TEXT NOT NULL,                   -- requester | worker
  kind TEXT NOT NULL,                       -- initial | offer | counter | accept
  userId TEXT,
  amount INTEGER NOT NULL,                  -- 추가 보상 금액
  reason TEXT,
  at TEXT NOT NULL,
  extra TEXT
);

-- 근무 가능 시간 등록 (PRD 4.4)
CREATE TABLE IF NOT EXISTS workers (
  id TEXT PRIMARY KEY,
  userId TEXT,
  name TEXT NOT NULL,
  region TEXT,
  radiusKm REAL,
  categories TEXT,                          -- JSON 배열
  expYears REAL,
  certs TEXT,                               -- JSON 배열
  slots TEXT,                               -- JSON 배열 'YYYY-MM-DDTHH'
  minHours REAL,
  minHourly INTEGER,                        -- 최저임금 이상
  mode TEXT,                                -- normal | standby | both
  arriveMin INTEGER,
  trust REAL,
  public INTEGER,
  intro TEXT,
  extra TEXT
);

-- 직접 근무 제안 (사업주·요청자 → 근무자)
CREATE TABLE IF NOT EXISTS offers (
  id TEXT PRIMARY KEY,
  workerId TEXT NOT NULL,
  fromId TEXT,
  fromRole TEXT,                            -- owner | requester
  fromName TEXT,
  pay INTEGER NOT NULL,
  hours REAL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending',   -- pending | accepted | rejected
  createdAt TEXT,
  extra TEXT
);

-- 대기 가능 시간 (PRD 5.3)
CREATE TABLE IF NOT EXISTS standby (
  id TEXT PRIMARY KEY,
  workerId TEXT NOT NULL,
  "start" TEXT NOT NULL,                    -- 'YYYY-MM-DDTHH:MM'
  "end" TEXT NOT NULL,
  region TEXT,
  arriveMin INTEGER,
  standbyPay INTEGER,
  hourly INTEGER,
  maxHours REAL,
  status TEXT NOT NULL DEFAULT 'available',
  extra TEXT
);

-- 사업주의 대기 계약 제안 (역경매)
CREATE TABLE IF NOT EXISTS standbyOffers (
  id TEXT PRIMARY KEY,
  standbyId TEXT NOT NULL,
  ownerId TEXT,
  ownerShop TEXT,
  standbyPay INTEGER NOT NULL,
  hourly INTEGER NOT NULL,
  callRule TEXT,
  status TEXT NOT NULL DEFAULT 'pending',   -- pending | accepted | rejected | auto_rejected (화면의 한국어 상태도 허용)
  createdAt TEXT,
  extra TEXT
);

-- 긴급 호출 (PRD 5.2)
CREATE TABLE IF NOT EXISTS emergencies (
  id TEXT PRIMARY KEY,
  shop TEXT NOT NULL,
  address TEXT,
  region TEXT,
  task TEXT,
  "start" TEXT NOT NULL,
  "end" TEXT NOT NULL,
  arriveMin INTEGER,
  respondMin INTEGER,
  basePay INTEGER NOT NULL,
  urgentExtra INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open',      -- open | accepted | confirmed | done | settled | canceled (화면 한국어 상태 허용)
  workerId TEXT,
  ownerId TEXT,
  createdAt TEXT,
  extra TEXT
);

-- 거래 (PRD 7절 상태 + 추가 보상 예치 escrow 모의)
CREATE TABLE IF NOT EXISTS deals (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,                       -- substitute | standby | emergency | offer
  refId TEXT NOT NULL,                      -- requests.id | standbyOffers.id | emergencies.id | offers.id
  applicationId TEXT,
  workerId TEXT NOT NULL,
  requesterId TEXT,
  ownerId TEXT,
  shop TEXT,
  basePay INTEGER NOT NULL DEFAULT 0,
  extraPay INTEGER NOT NULL DEFAULT 0,      -- 합의 추가 보상 (체결가)
  total INTEGER NOT NULL DEFAULT 0,
  category TEXT,
  startAt TEXT,                             -- 시간 겹침 검사용
  endAt TEXT,
  status TEXT NOT NULL,                     -- selected | agreed_deposit | confirmed | working | done | settled | canceled | contracted ...
  escrowStatus TEXT NOT NULL DEFAULT 'none',-- none | held | released | refunded
  escrowAmount INTEGER NOT NULL DEFAULT 0,
  escrowAt TEXT,
  workerAgreedAt TEXT,
  confirmedAt TEXT,
  doneAt TEXT,
  settledAt TEXT,
  canceledAt TEXT,
  createdAt TEXT,
  updatedAt TEXT,
  extra TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS deals_kind_ref ON deals(kind, refId);

-- 알림 (PRD 8절). 상태가 바뀔 때마다 한 줄씩 쌓인다.
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  "to" TEXT NOT NULL,
  text TEXT NOT NULL,
  at TEXT NOT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  kind TEXT,
  refId TEXT,
  seq INTEGER,                              -- 같은 분에 쌓인 알림 순서
  extra TEXT
);
CREATE INDEX IF NOT EXISTS notifications_to ON notifications("to");
CREATE INDEX IF NOT EXISTS applications_request ON applications(requestId);
CREATE INDEX IF NOT EXISTS applications_worker ON applications(workerId);
CREATE INDEX IF NOT EXISTS negotiations_app ON negotiations(applicationId);
