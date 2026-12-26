import { PGlite } from "@electric-sql/pglite";
import { Pool } from "pg";
import { readFileSync } from "node:fs";
import { randomUUID, scryptSync, createHash } from "node:crypto";
export const demo = process.env.MM_MODE === "demo";
if (demo && process.env.DATABASE_URL)
  throw Error("Demo requires isolated local storage");
const g = globalThis as any;
export function db() {
  return (g.makanDB ??= process.env.DATABASE_URL
    ? new Pool({
        connectionString: process.env.DATABASE_URL,
        statement_timeout: 7000,
      })
    : new PGlite(demo ? "./.sample" : "./.local"));
}
export async function sql(s: string, ...a: any[]): Promise<any[]> {
  return (await db().query(s, a)).rows;
}
export const uid = () => randomUUID(),
  hash = (s: string) => createHash("sha256").update(s).digest("hex"),
  password = (s: string, id: string) => scryptSync(s, id, 64).toString("hex");
export async function setup() {
  let s = readFileSync("migration.sql", "utf8");
  for (const stmt of s.split(";")) if (stmt.trim()) await sql(stmt);
  for (const [title, answer] of Object.entries({
    "Buy a home":
      "Filter Buy by area and price. Compare asking prices, inspect in person and arrange independent title checks.",
    "Rent a property":
      "Choose Rent, set monthly budget and furnishing, then open a home to request a visit.",
    "List or add a property":
      "Sign in and open List Property. Enter specifications, add media, preview and submit for moderation.",
    "Verify an agent":
      "Check the scope on the public agent profile. A confirmed email does not prove title or agency authority.",
    "3D viewer":
      "Open a model on its listing, drag to orbit, scroll to zoom and choose a room or floor. Reset restores the default view.",
    "Upload floor plan or GLB model":
      "Use the media step of List Property. Use a PNG or JPEG plan and a self-contained binary GLB, up to 4 MB per file.",
    "Calculators and yield":
      "Use the calculator menu. Supply rates and costs yourself. Estimates exclude unentered fees.",
    "Account login password":
      "Use Sign In with your email or request a recovery code. Check your inbox for verification.",
    "Contact and appointment":
      "Use Request visit on a listing. Check your dashboard for an agent response. A request alone does not confirm a booking.",
    "Rules policies privacy":
      "Only submit material you have permission to share. Sensitive documents are restricted to the owner and administrators.",
  }))
    await sql(
      "insert into knowledge values($1,$2) on conflict do nothing",
      title,
      answer,
    );
}
