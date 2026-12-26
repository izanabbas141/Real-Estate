import type { QueryResultRow } from "pg";

/** Minimal shared interface over PostgreSQL (pg) and embedded PostgreSQL (PGlite). */
export interface Db {
  query<T extends QueryResultRow = QueryResultRow>(sql: string, params?: unknown[]): Promise<{ rows: T[]; count: number }>;
  exec(sql: string): Promise<void>;
  tx<T>(fn: (db: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export async function connect(url = process.env.DATABASE_URL || "pglite://./.data/makanmap"): Promise<Db> {
  if (url.startsWith("pglite://")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { mkdirSync } = await import("node:fs");
    const { dirname } = await import("node:path");
    const dir = url.slice("pglite://".length);
    if (dir !== "memory") mkdirSync(/* turbopackIgnore: true */ dirname(dir), { recursive: true });
    const lite = dir === "memory" ? new PGlite() : new PGlite(dir);
    await lite.waitReady;
    type Q = Pick<typeof lite, "query" | "exec">;
    const wrap = (q: Q): Db => ({
      async query<T extends QueryResultRow>(sql: string, params: unknown[] = []) {
        const r = await q.query<T>(sql, params);
        return { rows: r.rows, count: r.affectedRows || r.rows.length };
      },
      async exec(sql) { await q.exec(sql); },
      tx: (fn) => (q === lite ? lite.transaction((t) => fn(wrap(t as unknown as Q))) as Promise<never> : fn(wrap(q))),
      close: () => lite.close(),
    });
    return wrap(lite);
  }
  const { default: pg } = await import("pg");
  pg.types.setTypeParser(20, Number);
  const pool = new pg.Pool({ connectionString: url, max: 10 });
  type C = { query: (sql: string, params?: unknown[]) => Promise<{ rows: QueryResultRow[]; rowCount: number | null }> };
  const wrap = (c: C, inTx = false): Db => ({
    async query<T extends QueryResultRow>(sql: string, params: unknown[] = []) {
      const r = await c.query(sql, params);
      return { rows: r.rows as T[], count: r.rowCount ?? 0 };
    },
    async exec(sql) { await c.query(sql); },
    async tx(fn) {
      if (inTx) return fn(wrap(c, true));
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const out = await fn(wrap(client as unknown as C, true));
        await client.query("COMMIT");
        return out;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  });
  return wrap(pool as unknown as C);
}

const store = globalThis as unknown as { __makanmapDb?: Promise<Db> };
export const getDb = () => (store.__makanmapDb ??= connect());
/** Test hook: inject an isolated database. */
export const setDb = (db: Db) => { store.__makanmapDb = Promise.resolve(db); };
export async function q<T extends QueryResultRow = QueryResultRow>(sql: string, params?: unknown[]) {
  return (await (await getDb()).query<T>(sql, params)).rows;
}
