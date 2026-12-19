import type { Database } from "bun:sqlite";

/** 앱 서비스가 유스케이스 하나를 한 트랜잭션으로 묶는다. 동기 함수만 (bun:sqlite). 안에서 또 부르면 savepoint. */
export type Tx = <T>(fn: () => T) => T;

export const createTx =
  (db: Database): Tx =>
  (fn) =>
    db.transaction(fn)();
