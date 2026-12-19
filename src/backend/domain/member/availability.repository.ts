import type { Database } from "bun:sqlite";
import type { Availability, ListWorkersQuery } from "./member.schema.ts";

type AvailabilityRow = {
  user_id: string;
  work_date: string;
  start_hour: number;
  end_hour: number;
  min_hours: number | null;
  areas: string;
  distance_km: number | null;
  fields: string;
  pay_type: "hourly" | "total";
  min_pay: number;
  work_type: "normal" | "standby" | "any";
  arrival_minutes: number | null;
  is_public: number;
  updated_at: string;
};

const toAvailability = (r: AvailabilityRow): Availability => ({
  userId: r.user_id,
  date: r.work_date,
  startHour: r.start_hour,
  endHour: r.end_hour,
  minHours: r.min_hours,
  areas: JSON.parse(r.areas),
  distanceKm: r.distance_km,
  fields: JSON.parse(r.fields),
  payType: r.pay_type,
  minPay: r.min_pay,
  workType: r.work_type,
  arrivalMinutes: r.arrival_minutes,
  isPublic: r.is_public === 1,
  updatedAt: r.updated_at,
});

export class AvailabilityRepository {
  constructor(private readonly db: Database) {}

  findByUser(userId: string): Availability | null {
    const row = this.db.query<AvailabilityRow, [string]>("SELECT * FROM availabilities WHERE user_id = ?").get(userId);
    return row ? toAvailability(row) : null;
  }

  upsert(a: Availability): void {
    this.db
      .query(
        `INSERT INTO availabilities (user_id, work_date, start_hour, end_hour, min_hours, areas, distance_km, fields,
                                     pay_type, min_pay, work_type, arrival_minutes, is_public, updated_at)
         VALUES ($userId, $date, $startHour, $endHour, $minHours, $areas, $distanceKm, $fields,
                 $payType, $minPay, $workType, $arrivalMinutes, $isPublic, $updatedAt)
         ON CONFLICT (user_id) DO UPDATE SET
           work_date = excluded.work_date, start_hour = excluded.start_hour, end_hour = excluded.end_hour,
           min_hours = excluded.min_hours, areas = excluded.areas, distance_km = excluded.distance_km,
           fields = excluded.fields, pay_type = excluded.pay_type, min_pay = excluded.min_pay,
           work_type = excluded.work_type, arrival_minutes = excluded.arrival_minutes,
           is_public = excluded.is_public, updated_at = excluded.updated_at`,
      )
      .run({ ...a, areas: JSON.stringify(a.areas), fields: JSON.stringify(a.fields), isPublic: a.isPublic ? 1 : 0 });
  }

  delete(userId: string): void {
    this.db.query("DELETE FROM availabilities WHERE user_id = ?").run(userId);
  }

  /** 공개된 근무 가능 시간. 시간 조건은 요청 범위를 다 덮는 사람만. */
  listPublic(q: Omit<ListWorkersQuery, "sort" | "page" | "limit">): Availability[] {
    const where = ["is_public = 1"];
    const params: Record<string, string | number> = {};
    if (q.date) {
      where.push("work_date = $date");
      params.date = q.date;
    }
    if (q.region) {
      where.push("EXISTS (SELECT 1 FROM json_each(areas) WHERE instr(json_each.value, $region) > 0)");
      params.region = q.region;
    }
    if (q.field) {
      where.push("EXISTS (SELECT 1 FROM json_each(fields) WHERE json_each.value = $field)");
      params.field = q.field;
    }
    if (q.startHour !== undefined) {
      where.push("start_hour <= $startHour");
      params.startHour = q.startHour;
    }
    if (q.urgent) where.push("arrival_minutes IS NOT NULL");
    if (q.endHour !== undefined) {
      where.push("end_hour >= $endHour");
      params.endHour = q.endHour;
    }
    return this.db
      .query<AvailabilityRow, Record<string, string | number>>(
        `SELECT * FROM availabilities WHERE ${where.join(" AND ")} ORDER BY updated_at DESC`,
      )
      .all(params)
      .map(toAvailability);
  }
}
