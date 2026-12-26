import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { Db } from "./db";

/** Forward-only, additive migrations. Each file runs once inside a transaction. */
export async function migrate(db: Db, dir = join(process.cwd(), "db/migrations")) {
  await db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const done = new Set((await db.query<{ name: string }>("SELECT name FROM schema_migrations")).rows.map((r) => r.name));
  const applied: string[] = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    if (done.has(file)) continue;
    await db.tx(async (t) => {
      await t.exec(readFileSync(join(dir, file), "utf8"));
      await t.query("INSERT INTO schema_migrations(name) VALUES ($1)", [file]);
    });
    applied.push(file);
  }
  return applied;
}
