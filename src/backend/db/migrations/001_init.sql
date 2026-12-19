-- 001_init: 첫 스키마
-- 시각은 모두 ISO 8601 UTC 문자열(Date#toISOString). 문자열 비교로 순서를 맞출 수 있다.
-- 금액은 원 단위 정수.

CREATE TABLE users (
  id            TEXT PRIMARY KEY,
  login_id      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name          TEXT NOT NULL,
  age           INTEGER NOT NULL,
  birth_date    TEXT NOT NULL,                  -- YYYY-MM-DD
  phone         TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('requester', 'worker')),
  character     TEXT NOT NULL DEFAULT 'santa',  -- 프로필 캐릭터 (S16)
  trust         REAL,                           -- 신뢰도 (없으면 신규)
  created_at    TEXT NOT NULL
);

CREATE TABLE sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX idx_sessions_user ON sessions(user_id);

-- 이력서: 근무자당 하나 (RS1·RS2). 경력은 resume_experiences 에 여러 건.
CREATE TABLE resumes (
  user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  fields     TEXT NOT NULL DEFAULT '[]',   -- JSON string[] 근무 분야
  documents  TEXT NOT NULL DEFAULT '[]',   -- JSON string[] 보유 서류
  intro      TEXT,                         -- 한 줄 소개
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE resume_experiences (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    TEXT NOT NULL REFERENCES resumes(user_id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL,
  place      TEXT NOT NULL,   -- 매장
  role       TEXT NOT NULL,   -- 역할 (바리스타)
  field      TEXT NOT NULL,   -- 분야 (카페)
  period     TEXT NOT NULL,   -- "2023.03 – 2025.02"
  duration   TEXT NOT NULL,   -- "2년"
  tasks      TEXT NOT NULL DEFAULT ''
);
CREATE INDEX idx_resume_experiences_user ON resume_experiences(user_id, sort_order);

-- 근무 가능 시간: 근무자당 하나 (S05)
CREATE TABLE availabilities (
  user_id         TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  work_date       TEXT NOT NULL,                 -- YYYY-MM-DD
  start_hour      INTEGER NOT NULL CHECK (start_hour BETWEEN 0 AND 23),
  end_hour        INTEGER NOT NULL CHECK (end_hour BETWEEN 1 AND 24),
  min_hours       INTEGER,                       -- 최소 근무 시간 (NULL = 상관없음)
  areas           TEXT NOT NULL DEFAULT '[]',    -- JSON string[]
  distance_km     INTEGER,
  fields          TEXT NOT NULL DEFAULT '[]',    -- JSON string[]
  pay_type        TEXT NOT NULL CHECK (pay_type IN ('hourly', 'total')),
  min_pay         INTEGER NOT NULL DEFAULT 0,
  work_type       TEXT NOT NULL DEFAULT 'any' CHECK (work_type IN ('normal', 'standby', 'any')),
  arrival_minutes INTEGER,                       -- 긴급 호출 후 도착 (NULL = 어려움)
  is_public       INTEGER NOT NULL DEFAULT 1,
  updated_at      TEXT NOT NULL
);

-- 대타 협상 (S04)
CREATE TABLE shifts (
  id                  TEXT PRIMARY KEY,
  requester_id        TEXT NOT NULL REFERENCES users(id),
  store_name          TEXT NOT NULL,
  address             TEXT NOT NULL,
  region              TEXT NOT NULL,             -- 동네 (성수동)
  category            TEXT NOT NULL,             -- 카페·음식점·판매·행사·기타
  work_date           TEXT NOT NULL,             -- YYYY-MM-DD
  start_time          TEXT NOT NULL,             -- HH:MM
  end_time            TEXT NOT NULL,             -- HH:MM
  break_minutes       INTEGER NOT NULL DEFAULT 0,
  tasks               TEXT,
  required_experience TEXT,
  base_pay            INTEGER NOT NULL,          -- 사장님 지급
  extra_pay           INTEGER NOT NULL,          -- 요청자 지급 (처음 제시)
  max_extra           INTEGER,                   -- 비공개 상한
  negotiable          INTEGER NOT NULL DEFAULT 1,
  auction_deadline    TEXT NOT NULL,
  confirm_by          TEXT NOT NULL,
  early_confirm       INTEGER NOT NULL DEFAULT 0,
  notes               TEXT,
  status              TEXT NOT NULL DEFAULT 'open'
                      CHECK (status IN ('open', 'selected', 'won', 'unsold', 'expired', 'canceled')),
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL
);
CREATE INDEX idx_shifts_status ON shifts(status);
CREATE INDEX idx_shifts_requester ON shifts(requester_id);

-- 지원(비공개 입찰)
CREATE TABLE bids (
  id             TEXT PRIMARY KEY,
  shift_id       TEXT NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
  worker_id      TEXT NOT NULL REFERENCES users(id),
  message        TEXT,
  amount         INTEGER NOT NULL,               -- 마지막 제안 금액 (추가 보상)
  agreed_amount  INTEGER,                        -- 합의된 추가 보상
  owner_approval TEXT NOT NULL DEFAULT 'pending' CHECK (owner_approval IN ('pending', 'approved', 'rejected')),
  status         TEXT NOT NULL DEFAULT 'active'  CHECK (status IN ('active', 'withdrawn', 'won', 'lost')),
  created_at     TEXT NOT NULL,
  updated_at     TEXT NOT NULL,
  UNIQUE (shift_id, worker_id)
);
CREATE INDEX idx_bids_worker ON bids(worker_id);

-- 보상 협상 내역 (S08·A05)
CREATE TABLE bid_offers (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  bid_id     TEXT NOT NULL REFERENCES bids(id) ON DELETE CASCADE,
  from_role  TEXT NOT NULL CHECK (from_role IN ('requester', 'worker')),
  amount     INTEGER NOT NULL,
  reason     TEXT,
  status     TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected', 'superseded')),
  created_at TEXT NOT NULL
);
CREATE INDEX idx_bid_offers_bid ON bid_offers(bid_id);

-- 사장님 승인 링크 (S09·S10). 로그인 없이 토큰으로만 연다.
CREATE TABLE approval_links (
  token      TEXT PRIMARY KEY,
  shift_id   TEXT NOT NULL REFERENCES shifts(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  revoked_at TEXT
);
CREATE INDEX idx_approval_links_shift ON approval_links(shift_id);

-- 직접 제안 (S15): 요청자 → 근무자
CREATE TABLE offers (
  id           TEXT PRIMARY KEY,
  requester_id TEXT NOT NULL REFERENCES users(id),
  worker_id    TEXT NOT NULL REFERENCES users(id),
  shift_id     TEXT REFERENCES shifts(id) ON DELETE SET NULL,
  store_name   TEXT NOT NULL,
  work_date    TEXT NOT NULL,
  start_time   TEXT NOT NULL,
  end_time     TEXT NOT NULL,
  tasks        TEXT,
  base_pay     INTEGER NOT NULL,
  extra_pay    INTEGER NOT NULL,
  message      TEXT,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected', 'canceled')),
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL
);
CREATE INDEX idx_offers_worker ON offers(worker_id);
CREATE INDEX idx_offers_requester ON offers(requester_id);

-- 거래: 협상 낙찰(source=auction) 또는 직접 제안 수락(source=offer)
CREATE TABLE deals (
  id                  TEXT PRIMARY KEY,
  source              TEXT NOT NULL CHECK (source IN ('auction', 'offer')),
  shift_id            TEXT REFERENCES shifts(id),
  bid_id              TEXT REFERENCES bids(id),
  offer_id            TEXT REFERENCES offers(id),
  requester_id        TEXT NOT NULL REFERENCES users(id),
  worker_id           TEXT NOT NULL REFERENCES users(id),
  store_name          TEXT NOT NULL,
  work_date           TEXT NOT NULL,
  start_time          TEXT NOT NULL,
  end_time            TEXT NOT NULL,
  base_pay            INTEGER NOT NULL,
  extra_pay           INTEGER NOT NULL,
  status              TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'canceled', 'expired')),
  requester_agreed_at TEXT,
  worker_agreed_at    TEXT,
  confirmed_at        TEXT,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL
);
CREATE INDEX idx_deals_requester ON deals(requester_id);
CREATE INDEX idx_deals_worker ON deals(worker_id);
CREATE INDEX idx_deals_shift ON deals(shift_id);

-- 채팅 (C01·C02): 확정된 거래마다 방 하나. 참여자 두 명을 방에 적어 둔다 (chat 도메인이 deals를 읽지 않게).
CREATE TABLE chat_rooms (
  id         TEXT PRIMARY KEY,
  deal_id    TEXT NOT NULL UNIQUE REFERENCES deals(id) ON DELETE CASCADE,
  user1_id   TEXT NOT NULL REFERENCES users(id),  -- 요청자
  user2_id   TEXT NOT NULL REFERENCES users(id),  -- 근무자
  created_at TEXT NOT NULL
);
CREATE INDEX idx_chat_rooms_user1 ON chat_rooms(user1_id);
CREATE INDEX idx_chat_rooms_user2 ON chat_rooms(user2_id);

CREATE TABLE chat_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  room_id    TEXT NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  sender_id  TEXT NOT NULL REFERENCES users(id),
  body       TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_chat_messages_room ON chat_messages(room_id, id);

CREATE TABLE chat_reads (
  room_id              TEXT NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  user_id              TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_read_message_id INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (room_id, user_id)
);

-- 알림 (S13 알림): 새로고침해도 남는다. 같은 내용을 WebSocket user:<id> 로도 보낸다.
CREATE TABLE notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL,      -- bid.created, offer.countered, approval.updated, deal.selected, deal.won, deal.lost, offer.received …
  text       TEXT NOT NULL,      -- 화면에 그대로 보여 줄 한국어 문장
  link       TEXT,               -- 누르면 갈 프론트 경로 (예: /bids/b1/negotiate)
  ref_id     TEXT,               -- 관련 ID (shift·bid·deal·offer)
  read_at    TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX idx_notifications_user ON notifications(user_id, id);
