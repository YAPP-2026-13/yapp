import type { ContentfulStatusCode } from "hono/utils/http-status";

/** 서비스가 던지는 오류. app.onError가 { error: { code, message } } 로 바꾼다. */
export class AppError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const badRequest = (message: string, code = "BAD_REQUEST") => new AppError(400, code, message);
export const unauthorized = (message = "로그인하면 이용할 수 있어요.", code = "UNAUTHORIZED") => new AppError(401, code, message);
export const forbidden = (message = "권한이 없어요.", code = "FORBIDDEN") => new AppError(403, code, message);
export const notFound = (message = "찾을 수 없어요.", code = "NOT_FOUND") => new AppError(404, code, message);
export const conflict = (message: string, code = "CONFLICT") => new AppError(409, code, message);
export const gone = (message: string, code = "GONE") => new AppError(410, code, message);

export type ErrorBody = { error: { code: string; message: string } };
export const errorBody = (code: string, message: string): ErrorBody => ({ error: { code, message } });
