// 마이그레이션 목록. 새 파일을 만들면 여기에 순서대로 추가한다 (id는 바꾸지 않는다).
import init from "./001_init.sql" with { type: "text" };
import shiftLocation from "./002_shift_location.sql" with { type: "text" };
import bidApprovedAt from "./003_bid_approved_at.sql" with { type: "text" };
import noShowDeposit from "./004_no_show_deposit.sql" with { type: "text" };

export type Migration = { id: string; sql: string };

export const MIGRATIONS: Migration[] = [
  { id: "001_init", sql: init },
  { id: "002_shift_location", sql: shiftLocation },
  { id: "003_bid_approved_at", sql: bidApprovedAt },
  { id: "004_no_show_deposit", sql: noShowDeposit },
];
