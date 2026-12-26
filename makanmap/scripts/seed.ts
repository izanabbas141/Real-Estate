import { connect } from "../src/server/db";
import { FIXTURE_PASSWORD, seedFixtures } from "../src/server/fixtures";
try { process.loadEnvFile(".env"); } catch {}
if (process.env.NODE_ENV === "production") { console.error("Refusing to load development fixtures in production."); process.exit(1); }
const db = await connect();
const real = (await db.query<{ n: number }>("SELECT count(*)::int n FROM listings WHERE NOT is_fixture")).rows[0].n;
if (real > 0) { console.error("This database holds real listings. Fixtures were not loaded."); await db.close(); process.exit(1); }
await seedFixtures(db);
console.log(`Demo data loaded. Accounts: buyer@, agent@, agent2@, admin@demo.makanmap.test  Password: ${FIXTURE_PASSWORD}`);
await db.close();
