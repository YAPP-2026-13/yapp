import { z } from "zod";
import type { $ZodError } from "zod/v4/core";
import { AppError } from "./errors.ts";

/**
 * zValidator 공통 훅: 실패하면 400 VALIDATION_ERROR 로 던진다.
 * 사용: zValidator("json", schema, onInvalid)
 */
export function onInvalid(result: { success: true } | { success: false; error: $ZodError }): void {
  if (!result.success) {
    const issue = result.error.issues[0];
    const where = issue?.path.length ? `${issue.path.join(".")}: ` : "";
    throw new AppError(400, "VALIDATION_ERROR", `입력값을 확인해 주세요. ${where}${issue?.message ?? ""}`.trim());
  }
}

// 자주 쓰는 필드
export const zDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "날짜를 YYYY-MM-DD 형식으로 입력해 주세요");
export const zTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$|^24:00$/, "시간을 HH:MM 형식으로 입력해 주세요");
export const zDateTime = z.string().refine((s) => !Number.isNaN(new Date(s).getTime()), "날짜와 시간을 다시 확인해 주세요");
export const zWon = z.number().int().min(0).max(10_000_000);
export const zCsv = z
  .string()
  .optional()
  .transform((s) => (s ? s.split(",").map((x) => x.trim()).filter(Boolean) : undefined));
