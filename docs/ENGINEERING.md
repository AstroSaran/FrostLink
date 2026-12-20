# FrostLink engineering guide

See the [city map guide](MAPS.md) for the current release.

Version 0.4.0 adds POST /api/compare and an IAM-only Lambda entry point. See the [interface and operational limits](PRIVATE_AWS.md).

## Running system

```mermaid
flowchart TD
 A["Dispatcher in Edge"] --> D["Local session and REST API"]
 D --> I["Landmark model and phrase parser"]
 D --> S["Shift transitions"]
 S --> C["Cedar authorization"]
 S --> B["SQLite immediate transaction"]
 B --> E["Server-sent change notification"]
 E --> A
 A --> Q["Queue planner and closure analysis"]
 Q --> D
 P["Standalone HTML"] --> F["Same policy and transition logic"]
 F --> X["IndexedDB per browser shift"]
```

A single dispatch desk owns each shift. The installed version uses the Windows user's access to the local launcher to open a dispatcher session. A 256-bit random ticket is checked against a digest in .local, expires after 90 seconds and can be used once. The local browser receives an eight-hour HttpOnly SameSite cookie. The server listens on loopback, checks Host and Origin, and enforces a small JSON body limit. Demo shift → Lock revokes that browser session. Other local users who can access the launcher's files may also open the desk. Keep the workstation account private. There is no per-worker identity, independent crew login or operational access audit. Do not expose the local service to a network.

Cedar authorizes reservation suitability. Crews are resources under the dispatcher's control. Each reservation, reassignment and group plan rechecks current data. Crew assignment prevents duplicate active jobs. Pickup prevents release in transit. Arrival releases the crew. Checkout releases the beds. A paused or stale site cannot accept an arrival. A transfer must fit a different eligible shelter before the original stock is released.

## Optional AWS architecture

```mermaid
flowchart TD
 U["Team key and shift code"] --> G["API Gateway HTTP API"]
 G --> L["Node 24 Lambda with time window"]
 L --> H["Team key check"]
 H --> C["Shift logic and Cedar"]
 C --> T["DynamoDB conditional writes and TTL"]
 H -. "Opt-in text" .-> B["Bedrock Nova Lite"]
 H -. "Opt-in PCM" .-> R["Transcribe streaming"]
 L --> W["CloudWatch Logs"]
```

The AWS design is staged only. The shared shift is a bounded snapshot with at most 300 requests and 100 events. Each successful DynamoDB save advances a revision. Races trigger a consistent reread and up to five attempts. A normal cloud shift has a 24-hour lifetime and a test fixture lasts one minute. Expired records may remain until TTL cleanup. If many users or agencies join, move to independent inventory and request items with transactional conditions, scoped identities and separate append-only audit logs.

## Storage schema

SQLite table `shifts(name TEXT PRIMARY KEY, payload TEXT NOT NULL)` stores one JSON object per named desk. IndexedDB uses database frostlink-workshop-1 and store shifts. DynamoDB uses pk (string), rev (number), payload (JSON string) and expires (Unix seconds). Older inventory, cases and logs tables are imported only when the same old database is opened by the data adapter. The 0.3 desktop launcher opens a separate operations.sqlite by default.

| Collection | Fields and constraints |
|---|---|
| shelters | Stable 3-digit id, name, lat/lng, capacity, history, familySpace, stepFree, free, verified (milliseconds or null), revision, optional closed. Status and age are derived. |
| requests | id, place index 0–9, people 1–12, family, accessible, urgency, created, version, state, shelter, optional crew, moving, heldAt, lastCrew, lastShelter. |
| events | at (milliseconds), message. Newest first. Export uses UTC. |
| derived | places, crews, now, engine, display status. Never trust a client-supplied score. |

## API contract

All paths below start with /api/. State-changing calls require POST and Content-Type application/json. Send the local session cookie issued by the launcher. X-Demo-Room selects a lowercase alphanumeric or hyphenated shift of up to 40 characters. A name beginning blank- creates an empty desk. The optional cloud service uses X-Demo-Key instead of the local cookie. Do not put keys in a URL.

| Route | Input | Result |
|---|---|---|
| GET state | Optional room header | Current inventory, requests, crews and recent events |
| GET matches?id=4 | Request ID | Ranked options, distances, Cedar exclusions and points |
| GET transfer?id=4 | Reserved request | Alternatives excluding the current shelter |
| GET example | None | Isolated four-bed fixture |
| GET events?room=desk | Local cookie | Local SSE invalidation, then refresh state |
| GET metrics | Local cookie | Per-process counts of interpreted phrases by method |
| POST interpret | phrase, up to 400 characters | Structured suggestion with ML score, margin and review flag |
| POST request | place, people, family, accessible, urgency | New ID. Urgency is Standard or Urgent. |
| POST reserve | id, version, shelter, revision | Remaining beds and policy version |
| POST batch | assignments array of 1–6 reserve objects | Group and person totals. Any conflict cancels the entire plan. |
| POST update | shelter, revision, free, optional closed | Refresh intake report. Free excludes currently occupied or held beds. |
| POST case | id, version, action | New state. Use assign with crew or null, pickup, arrive, depart, cancel, release or reroute with shelter and revision. |
| POST trial and attempt | Empty object, then trial and id 1 or 2 | Isolated last-bed race |
| POST lock | Empty object | Revoke local session |
| POST extract and transcribe | Optional AWS-only phrase or language and base64 PCM | Suggestions only. Both disabled by default. |

A fresh example reservation body is `{"id":4,"version":0,"shelter":"252","revision":0}`. Always obtain current revisions first. A conflict (409) requires a new read. Input errors use 400, authentication 401, disabled features 403, expired races 410, oversized local requests 413 and provider validation errors 422. If the connection drops during a write, inspect Activity before retrying. Booking retries are version checked. New-case creation does not have an idempotency key.

## Building and operations

Node 24 is recommended. Run npm ci, npm test, npm run build, npm run smoke and npm start. Run node qa/bench.js separately to refresh local benchmarks. The desktop release includes approved runtime files so it can start without an npm download on this PC. Use npm ci before rebuilding from a bare source checkout. The portable build runs without Node or a network. It must be opened in a normal browser supporting IndexedDB, WebAssembly and JavaScript. No data synchronizes between the different storage modes.

## Video and private mode in 0.7.0

The HTML file embeds the film and still via data URIs. The desktop serves MP4 and JPEG byte ranges with explicit MIME types. The separate HTTP Lambda adapter can encode these assets as binary responses. The tested IAM-only bundle excludes the film and has no HTTP entry point.

In optional private desktop mode the local session gate protects the loopback API. The server validates operation, shift, expiry and call count before invoking Lambda via the AWS CLI. Only structured requests are forwarded. The desktop interprets free text locally. No shared write is retried against SQLite. See [AWS configuration](PRIVATE_AWS.md).

## Interactive reporting in 0.6.0

The portable build inlines the catalog, polygons, model, charts, Leaflet and Cedar. The desktop service serves the same assets. The optional AWS exercise runs the practice room only. The dashboard computes a seven-day window from the snapshot and accepted local observations. The SVG map, trend, coverage ring and directory share the same filter state. The historical district matrix uses the whole directory and passes an explicit date and district back to the overview. Neither the animation nor the inference path writes to inventory.

## Delhi field desk API

Use X-Demo-Room with the value field-delhi for the field desk on the authenticated desktop API. The browser supplies this automatically. A field- prefix creates an empty queue and inventory. The training room remains distinct.

| Route | Contract |
|---|---|
| GET /api/directory | A read-only catalog and the published occupancy model, including evaluation metadata. |
| GET /api/state | Adds field, reportRevision and imports. Each imported date stores a keyed map of day/night values and a local timestamp. |
| POST /api/observations | An object with revision, YYYY-MM-DD date and rows of [three-digit code, day count or null, night count or null]. Maximum 383 distinct codes. Counts are integers 0 through 10,000. No overwrite of observed values. |
| POST /api/update | For a field room send shelter, revision, confirmed true, method Phone or On site, observedAt in epoch milliseconds, free, closed, familySpace, stepFree, lat and lng. Both coordinates may be null. A first report has revision zero. |
| POST /api/reserve, /api/batch and /api/case reroute | Include accepted true to attest staff acceptance of all groups in the operation. Inventory revision and request version checks still apply. |

A 409 requires rereading state before retry. Invalid input returns 400. SQLite commits under BEGIN IMMEDIATE. IndexedDB uses a single read-write transaction per mutation. Both use shift.js. The catalog and fitted model are immutable release assets. Local imports and attestations belong only to a shift. There is no cross-mode replication.

The field desk does not increase free places after a cancellation, transfer or checkout. A fresh check must confirm the new count. Reserved places are credited only when evaluating eligibility for that same group's pickup or check-in. The dashboard and planner never use the estimated count as stock.
