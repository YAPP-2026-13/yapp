-- 대타 공고 좌표 (지도·거리 표시·가까운 순) — 없으면 NULL
ALTER TABLE shifts ADD COLUMN lat REAL;
ALTER TABLE shifts ADD COLUMN lng REAL;
-- 필요한 경력(개월). NULL = 경력 무관. required_experience(글)에서 뽑거나 직접 받는다 (S02 경력 필터)
ALTER TABLE shifts ADD COLUMN required_months INTEGER;
