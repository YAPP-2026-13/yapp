-- 004: 노쇼 보증금. 요청자가 S12에서 확정할 때 기본 급여의 절반(100원 단위 버림)을 예치한다 (테스트 결제, 실제 돈은 움직이지 않음).
--   deposit_status: none(아직 예치 전) → held(예치) → refunded(근무 완료·노쇼 신고·확정 전 취소) | forfeited(확정 후 요청자 취소 → 근무자에게)
--   outcome: 확정 거래의 결과. completed(근무 완료) | no_show(근무자 노쇼). 결과가 나도 status 는 confirmed 로 둔다.
ALTER TABLE deals ADD COLUMN deposit_amount INTEGER NOT NULL DEFAULT 0;
ALTER TABLE deals ADD COLUMN deposit_status TEXT NOT NULL DEFAULT 'none'
  CHECK (deposit_status IN ('none', 'held', 'refunded', 'forfeited'));
ALTER TABLE deals ADD COLUMN outcome TEXT CHECK (outcome IN ('completed', 'no_show'));
ALTER TABLE deals ADD COLUMN completed_at TEXT;
ALTER TABLE deals ADD COLUMN no_show_at TEXT;
ALTER TABLE deals ADD COLUMN canceled_at TEXT;

-- 근무자 노쇼 횟수 (S07·S08·S14 "노쇼 N회")
ALTER TABLE users ADD COLUMN no_show_count INTEGER NOT NULL DEFAULT 0;
