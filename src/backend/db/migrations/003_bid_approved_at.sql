-- 사장님이 지원을 승인한 시각 (거래 화면 "사장님 승인" 단계). 승인 아니면 NULL.
ALTER TABLE bids ADD COLUMN approved_at TEXT;
