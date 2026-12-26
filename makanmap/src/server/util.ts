import { createHash, randomBytes } from "node:crypto";
export const newId = (p: string) => `${p}_${randomBytes(9).toString("base64url")}`;
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const iso = (d: unknown) => (d instanceof Date ? d.toISOString() : String(d));
export const day = (d: unknown) => iso(d).slice(0, 10);
