# MakanMap Pakistan

Property search for Pakistan with a map, comparison, calculators, a 3D viewer, visit requests and an assistant that uses the same live records.

## Run it on your computer

You need [Node.js 22](https://nodejs.org) or newer. No separate database is needed for development.

```
npm install
npm run setup
npm run dev
```

Open http://localhost:3000. `npm run setup` creates the database in `.data/` and loads labelled demo listings. Stop the dev server before running it again.

Demo accounts (password `makanmap-demo-2026`):

| Email | Role |
|---|---|
| buyer@demo.makanmap.test | Visitor |
| agent@demo.makanmap.test | Agent for Islamabad listings |
| agent2@demo.makanmap.test | Agent for Punjab listings |
| admin@demo.makanmap.test | Admin |

## Connect Claude

1. Copy `.env.example` to `.env`.
2. Create an API key in the Claude Console and set `ANTHROPIC_API_KEY`.
3. Restart. The "Basic mode" note in the chat disappears.

Without a key, the chat uses fixed rules and says so. It calls the same tools either way. Keep `.env` out of Git. To add another provider, implement `Provider` in `src/server/ai/provider.ts`.

## Try this

1. Open Buy, then the chat: `Islamabad mein 2 crore tak 5 Marla ka ghar dikhao`
2. `In dono ko compare karo`
3. Open #101 and ask: `Take me to the kitchen`
4. `Monthly rent 80,000 hai, rental yield calculate karo` (4.8% gross)
5. Sign in as buyer: `Is property ki visit kal 5 baje`, then Confirm
6. Sign in as agent and confirm the visit

## Test

```
npm run lint
npm run typecheck
npm test
npx playwright install chromium
npm run build && npm run test:e2e
```

`TEST_DATABASE_URL` runs the integration tests on an **empty** PostgreSQL database.

## Deploy

1. Create a PostgreSQL 14+ database and set `DATABASE_URL`.
2. Set `SITE_URL` to your HTTPS address and `ANTHROPIC_API_KEY`.
3. Run `npm run db:migrate`. Do not run `db:seed`: it refuses in production and when real listings exist.
4. Run `npm run build` and `npm start` on any Node host. The built-in database is for development and single-server demos only.
5. Set `TRUST_PROXY=1` only if your proxy overwrites `X-Forwarded-For`.
6. Use a map tile provider that allows your traffic (`NEXT_PUBLIC_MAP_TILES`). OpenStreetMap's public server is for light use. Set this before building.

More: [what is built and what is not](docs/STATUS.md), [API and tools](docs/API.md), [permissions](docs/PERMISSIONS.md), [3D manifest](docs/VIEWER.md).
