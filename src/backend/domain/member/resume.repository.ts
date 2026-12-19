import type { Database } from "bun:sqlite";
import { summarizeResume, type Experience, type Resume } from "./member.schema.ts";

type ResumeRow = {
  user_id: string;
  name: string;
  fields: string;
  documents: string;
  intro: string | null;
  created_at: string;
  updated_at: string;
};

type ExperienceRow = {
  user_id: string;
  sort_order: number;
  place: string;
  role: string;
  field: string;
  period: string;
  duration: string;
  tasks: string;
};

const toExperience = (r: ExperienceRow): Experience => ({
  order: r.sort_order,
  place: r.place,
  role: r.role,
  field: r.field,
  period: r.period,
  duration: r.duration,
  tasks: r.tasks,
});

const toResume = (r: ResumeRow, experiences: Experience[]): Resume => ({
  userId: r.user_id,
  name: r.name,
  fields: JSON.parse(r.fields),
  experiences,
  documents: JSON.parse(r.documents),
  intro: r.intro,
  summary: summarizeResume(experiences),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export type ResumeWrite = Omit<Resume, "summary">;

export class ResumeRepository {
  constructor(private readonly db: Database) {}

  findByUser(userId: string): Resume | null {
    return this.findMany([userId])[0] ?? null;
  }

  findMany(userIds: string[]): Resume[] {
    if (!userIds.length) return [];
    const marks = userIds.map(() => "?").join(", ");
    const rows = this.db.query<ResumeRow, string[]>(`SELECT * FROM resumes WHERE user_id IN (${marks})`).all(...userIds);
    const exps = this.db
      .query<ExperienceRow, string[]>(`SELECT * FROM resume_experiences WHERE user_id IN (${marks}) ORDER BY user_id, sort_order`)
      .all(...userIds);
    return rows.map((r) => toResume(r, exps.filter((e) => e.user_id === r.user_id).map(toExperience)));
  }

  /** 이력서와 경력을 통째로 바꾼다. 앱 서비스 트랜잭션 안에서 부른다. */
  replace(r: ResumeWrite): void {
    this.db
      .query(
        `INSERT INTO resumes (user_id, name, fields, documents, intro, created_at, updated_at)
         VALUES ($userId, $name, $fields, $documents, $intro, $createdAt, $updatedAt)
         ON CONFLICT (user_id) DO UPDATE SET
           name = excluded.name, fields = excluded.fields, documents = excluded.documents,
           intro = excluded.intro, updated_at = excluded.updated_at`,
      )
      .run({
        userId: r.userId,
        name: r.name,
        fields: JSON.stringify(r.fields),
        documents: JSON.stringify(r.documents),
        intro: r.intro,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
      });
    this.db.query("DELETE FROM resume_experiences WHERE user_id = ?").run(r.userId);
    const insert = this.db.query(
      `INSERT INTO resume_experiences (user_id, sort_order, place, role, field, period, duration, tasks)
       VALUES ($userId, $order, $place, $role, $field, $period, $duration, $tasks)`,
    );
    for (const e of r.experiences) insert.run({ userId: r.userId, ...e });
  }

  delete(userId: string): void {
    this.db.query("DELETE FROM resumes WHERE user_id = ?").run(userId);
  }
}
