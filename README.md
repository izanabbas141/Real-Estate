# MakanMap Pakistan

A runnable development version built from the supplied master brief. This is a local full-stack project with fictional data, not a deployed real estate service. All five architectural images are AI-generated illustrations. The sample model is a schematic Three.js cutaway. No rights, prices, approvals or transactions are asserted about real property.

## Run on Windows, macOS or Linux

Use Node 24 and npm. Extract the ZIP first. Open a terminal in the directory containing package.json.

```sh
npm ci
npm run demo
```

Open http://127.0.0.1:3000 . The demo launcher seeds an isolated embedded PostgreSQL database in .sample before launching Next locally. Use one server per embedded database. Close it with Ctrl+C before another setup or test. Repeating the seed preserves existing records. If PowerShell blocks npm.ps1, use npm.cmd instead of npm. No Docker, database account or AI key is needed for the demo.

| Login | Password | Try |
| --- | --- | --- |
| user@example.test | MakanDemo!26 | Compare, save and request a visit |
| agent@example.test | MakanDemo!26 | Manage owned listings and respond to requests |
| admin@example.test | MakanDemo!26 | Open /admin to review submissions |

Demo verification codes appear in the form. Use fake details. Never expose demo mode to the public.

## Guided walkthrough

1. Sign in as the demo user before starting chat. Guest and account histories are separate.
2. Open the gold sparkle button and ask “Islamabad mein 2 crore tak 5 Marla house find karo.” Records 105 and 106 should appear. Open the map to edit the linked filters. Use Compare on cards for the manual tray, or ask “Compare the first two.”
3. Ask “Monthly rent 80,000 hai, rental yield calculate karo.” The first result costs PKR 20 million. Gross annual rent is PKR 960,000. Open its calculator and choose Yield with annual expenses of 120000 to see 4.2% net. Treat every rate and future value as a personal assumption.
4. On /property/105 try “Show me the first floor” and “Take me to the kitchen”. On /project/p1 try “Show me the 2-bedroom apartment”. Use the manual selector, rotate by dragging or zoom with the wheel. Uploaded GLBs only support orbit and reset.
5. Ask “Save this property” on a property page. Review, confirm and check Wishlist. Request a future time in Pakistan. Confirm the submission and check Dashboard. Sign out, then sign in as the agent and accept the request. Return as the user to check status.
6. Use /list to submit a property. The browser keeps a new draft on this device. Coordinates are optional and public if entered. Use the admin account to review it. Editing a listing returns it to pending moderation.

## Deployment and data

Use an isolated staging database first. Keep MM_MODE unset outside the demo. The standalone setup script reads exported environment variables. For a local file use `node --env-file=.env.local --import tsx setup.ts`. Next reads .env.local automatically. Copy .env.example to that filename and supply real settings privately.

- DATABASE_URL selects a PostgreSQL server. Use a TLS connection, least-privilege role and backups. If omitted the app uses a separate PGlite directory .local which requires persistent disk and a single process. migration.sql uses additive table creation. Run npm run setup against the chosen database before starting. This also installs the local help articles.
- APP_URL is the canonical public origin, without a trailing slash. Set HTTPS for secure cookies. Terminate TLS at a trusted reverse proxy. Overwrite the X-Real-IP header there and enforce request size and rate limits. The included limiter is per process.
- MAIL_WEBHOOK receives an authenticated JSON POST with email and code for verification and recovery. MAIL_TOKEN supplies the bearer credential. Return 2xx only after accepting delivery. Live sign-up requires this service. After verifying a real account, an operator may bootstrap the first administrator with `npm run setup -- admin your-email@example.com` using exported environment variables.
- AI_URL is the full URL of a compatible chat completions endpoint supporting forced function calls. Set AI_KEY and AI_MODEL on the server. Only unresolved searches use the optional translation adapter. It receives the current text. No account history, document, SQL or mutation tool is provided. USD_PER_TOKEN is an optional blended estimate for logs. Deterministic tools work locally. Responses can be returned as newline-delimited chunks after computation. This is not continuous LLM token generation.
- Leaflet uses the tile URL in app/map.tsx. Replace it with a licensed production provider at scale, preserving attribution. Without tiles use the result list. Coordinates are from listing authors. Seed coordinates are approximate.
- Media uses the media table and GET /api?file=ID. JPEG and PNG are re-encoded to WebP, private documents are image-only. GLB 2 files must be self-contained. Each file is limited to 4 MiB. Before public deployment add malware scanning, model resource limits, storage quotas and a retention policy. Keep sensitive storage private.
- Alerts show current matches in Dashboard. Newsletter subscriptions are stored. External notification dispatch, calendar integration and marketing delivery require a separate worker and provider. No outbound delivery is implied.
- Build with npm run build and start with npm start. Use a persistent Node server. Never copy .sample, .local or environment secrets into the deployment.

## API and permissions

Read CONTRACTS.md for operation names, model commands and access checks. See REPORT.md for verification scope, known limitations and follow-up work.

## Reproduce tests

```sh
npm run lint
npm run typecheck
npm test
npm run build
```

The integration and browser tests write test activity. Run only on a disposable seeded demo. In PowerShell use the following in a new checkout.

```powershell
$env:MM_MODE="demo"
npm run seed
npm start -- -H 127.0.0.1 -p 3111
```

In another terminal run `npm run integration`, then `npx playwright install chromium` and `npm run browser`. For Windows set SHOTS to an existing temporary directory first, e.g. `$env:SHOTS=$env:TEMP`. BASE overrides the server URL and CHROMIUM may name an existing executable. For an outage drill use a dummy AI_KEY and AI_URL=http://127.0.0.1:1 on the test server. The browser script disables external tiles deliberately and checks the fallback. Browser screenshots are local test output.

