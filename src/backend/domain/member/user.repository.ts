import type { Database } from "bun:sqlite";
import type { Role, User } from "./member.schema.ts";

type UserRow = {
  id: string;
  login_id: string;
  password_hash: string;
  name: string;
  age: number;
  birth_date: string;
  phone: string;
  role: Role;
  character: string;
  trust: number | null;
  no_show_count: number;
  created_at: string;
};

export type UserRecord = User & { passwordHash: string };

const toUser = (r: UserRow): UserRecord => ({
  id: r.id,
  loginId: r.login_id,
  passwordHash: r.password_hash,
  name: r.name,
  age: r.age,
  birthDate: r.birth_date,
  phone: r.phone,
  role: r.role,
  character: r.character,
  trust: r.trust,
  noShowCount: r.no_show_count,
  createdAt: r.created_at,
});

export class UserRepository {
  constructor(private readonly db: Database) {}

  findById(id: string): UserRecord | null {
    const row = this.db.query<UserRow, [string]>("SELECT * FROM users WHERE id = ?").get(id);
    return row ? toUser(row) : null;
  }

  findByLoginId(loginId: string): UserRecord | null {
    const row = this.db.query<UserRow, [string]>("SELECT * FROM users WHERE login_id = ?").get(loginId);
    return row ? toUser(row) : null;
  }

  findMany(ids: string[]): UserRecord[] {
    if (!ids.length) return [];
    const marks = ids.map(() => "?").join(", ");
    return this.db.query<UserRow, string[]>(`SELECT * FROM users WHERE id IN (${marks})`).all(...ids).map(toUser);
  }

  insert(u: UserRecord): void {
    this.db
      .query(
        `INSERT INTO users (id, login_id, password_hash, name, age, birth_date, phone, role, character, trust, created_at)
         VALUES ($id, $loginId, $passwordHash, $name, $age, $birthDate, $phone, $role, $character, $trust, $createdAt)`,
      )
      .run(u);
  }

  /** 노쇼 제재: 횟수 +1, 신뢰도가 있으면 penalty 만큼 내린다 (0 아래로는 안 내려감) */
  recordNoShow(id: string, penalty: number): void {
    this.db
      .query("UPDATE users SET no_show_count = no_show_count + 1, trust = CASE WHEN trust IS NULL THEN NULL ELSE MAX(0, ROUND(trust - ?2, 1)) END WHERE id = ?1")
      .run(id, penalty);
  }

  update(id: string, patch: { name?: string; phone?: string; character?: string; role?: Role }): void {
    this.db
      .query(
        `UPDATE users SET name = COALESCE($name, name), phone = COALESCE($phone, phone), character = COALESCE($character, character),
           role = COALESCE($role, role)
         WHERE id = $id`,
      )
      .run({ id, name: patch.name ?? null, phone: patch.phone ?? null, character: patch.character ?? null, role: patch.role ?? null });
  }
}
