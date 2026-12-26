# Application contracts

## HTTP

POST /api accepts JSON with an op string and requires the X-Makan header set to 1. Use same-origin requests with cookies. Every JSON response includes a request id. HTTP 400 includes error for invalid input, stale confirmations, unavailable services or denied access. The application uses one dispatcher in app/api/route.ts. GET /api?file=ID checks visibility and returns re-encoded image or GLB bytes. Never use actor IDs supplied by clients as authentication.

| Operation | Inputs | Outcome |
| --- | --- | --- |
| load | none | Published inventory, projects, agent summaries, knowledge, current actor, scoped records and recent chat |
| register / verify | email, name and pass, then email and code | Email verification |
| recover / reset | email, then email, code and pass | New password, revoked sessions |
| login / logout | email and pass / none | Seven-day HttpOnly session / revocation |
| chat | q, ctx containing path and optional id, project or filters | result with text and optional cards, ids, compare, filters, result, action, link or viewer |
| ack | request, ok | Resolves a waiting viewer message once for this actor |
| clear | none | Removes this actor's chat records |
| calculate | tool, values | Decimal calculation with named outputs |
| prepare | action | id and summary for confirmation |
| confirm / cancel | pending from prepare | Consumes the actor-bound pending entry, once, within ten minutes |
| upload | kind, data (base64) | File id owned by the current account |
| newsletter / feedback | value | Stored subscription or feedback |

Chat clients can request application/x-ndjson. Read each chunk string and the terminal result object. The server computes the tool response before it sends any chunks. The provider has a single translation tool, search(query). It cannot call the write dispatcher. Messages are limited to 600 characters and the active thread uses the most recent 30 turns. Guest history uses a separate cookie. Clear chat deletes the actor's chat history, including older turns.

## Tool examples

```json
{"op":"chat","q":"Show me the first floor","ctx":{"path":"property","id":"105"}}
{"op":"calculate","tool":"Yield","values":{"Purchase":20000000,"Monthly rent":80000,"Annual expenses":120000}}
{"op":"prepare","action":{"kind":"Visit","target":"105","time":"2035-06-01T12:30","message":"Please confirm this time"}}
```

Search and comparison use public IDs from the load response. The manual interface and the server-side search tool share lib/core.ts. Filter names are city, area, type, commercial, deal, min, max, beds, baths, size, to, unit, marla, verified, model, possession, furnished, sort, page and bounds. A society is part of area. Bounds order is west, south, east, north. Size and to are inclusive. Set both equal for exact size. Pages are zero based. Rent is monthly. One Kanal uses 20 Marla. One square yard uses nine square feet, one acre 43,560 square feet.

Available calculation names and fields are in calcs in lib/core.ts. ARV uses subject plus optional Repairs and Adjustment percentage. Only dated observations with kind sold and nonempty evidence within the last 365 days qualify. A trusted data operator must import those observations separately. The range uses three or more published comparable records, matching area, city, type and within 20% of subject size. It is a screening estimate only. No sold observations are seeded.

## Permissions

| Actor | Allowed operations |
| --- | --- |
| Visitor | Browse published data, compare, calculate, chat, acknowledge own viewer commands, clear own history, register, subscribe |
| Signed-in member | Save, Remove, Search, Alert, Visit, Inquiry, Callback, Review, Ticket, Profile, Delete own search/alert/review, upload assets, Submit a listing |
| Listing owner | Edit through Submit with target ID, Archive owned listing, Respond to leads for owned listings |
| Agent | Member and owner controls with public directory entry and agent dashboard |
| Administrator | Publish, Reject, Verify, Archive, Role, Project, Respond to support requests, inspect private media |
| Disabled account | Session no longer grants user permissions |

The first response to a Visit is Submitted. Only an authorized Respond action can mark it Accepted. Time is interpreted as Asia/Karachi. A pending action is deleted before execution. After an ambiguous network failure check the dashboard before submitting again. A new preparation is a distinct request. Project editing uses structured JSON with title, developer, city, status, progress, completion, plan, amenities, possession and units. Unit fields are type, price, beds, sqft and floor. See setup.ts for an example.

## Example viewer manifest and envelope

```json
{
  "version": "1",
  "floor": ["Ground","First"],
  "room": ["Kitchen","Master bedroom","Living room","Balcony"],
  "feature": ["Garden","Parking"],
  "unit": ["Studio","2-bedroom"],
  "view": ["Exterior","Interior","Floor plan","Exploded","Isometric","Reset"]
}
```

```json
{"id":"105","scope":"property","model":"sample","version":"1","request":"unique-request-id","kind":"room","value":"Kitchen"}
```

Project units use scope project and the project ID. The browser checks scope, ID, version and model before applying a known command. A camera move reports completion after rendering. Interruptions report failure. The sample manifest maps to procedural geometry in app/viewer.tsx. It does not describe real homes. Unknown rooms and unsupported uploads do not authorize freeform scene code.

