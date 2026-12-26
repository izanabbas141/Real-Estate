export type ErrorCode = "INVALID_INPUT" | "AUTH_REQUIRED" | "FORBIDDEN" | "NOT_FOUND" | "UNAVAILABLE" | "CONFLICT" | "EXPIRED" | "RATE_LIMITED" | "INSUFFICIENT_DATA" | "TIMEOUT" | "INTERNAL";
const status: Record<ErrorCode, number> = { INVALID_INPUT: 400, AUTH_REQUIRED: 401, FORBIDDEN: 403, NOT_FOUND: 404, UNAVAILABLE: 503, CONFLICT: 409, EXPIRED: 410, RATE_LIMITED: 429, INSUFFICIENT_DATA: 422, TIMEOUT: 504, INTERNAL: 500 };
export class AppError extends Error {
  status: number;
  constructor(public code: ErrorCode, message: string) { super(message); this.status = status[code]; }
}
