// SQL 파일을 문자열로 import 한다: import sql from "./001_init.sql" with { type: "text" };
declare module "*.sql" {
  const sql: string;
  export default sql;
}
