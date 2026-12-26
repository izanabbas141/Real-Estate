import { connect } from "../src/server/db";
import { migrate } from "../src/server/migrate";
import { seedContent } from "../src/server/fixtures";
try { process.loadEnvFile(".env"); } catch {}
const db = await connect();
const done = await migrate(db);
await seedContent(db);
console.log(done.length ? `Applied: ${done.join(", ")}` : "Database is up to date.");
await db.close();
