// bun run db:reset — DB 파일을 지우고 스키마부터 다시 만든 뒤 시드를 넣는다.
import { rmSync } from "node:fs";
import { DEFAULT_DB_PATH, openDb } from "./connection.ts";
import { seed } from "./seed.ts";

for (const suffix of ["", "-wal", "-shm"]) rmSync(DEFAULT_DB_PATH + suffix, { force: true });
const db = openDb();
await seed(db);
db.close();
console.log(`DB 초기화 + 시드 완료 → ${DEFAULT_DB_PATH}`);
