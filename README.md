# FrostLink

**Team Codezilla · Winter Hacks 2026 · Saran MP and Shagini Selvakumar**

A dispatcher near Old Delhi Railway Station needs two places for a family. The closest shelter has a stale report. FrostLink shows why that option is excluded, ranks fresh alternatives and checks the chosen shelter again at reservation time.

This is a training prototype. Do not use it to find emergency accommodation, dispatch rescue teams or record personal information. The ten locations are approximate. The map is illustrative and cannot be used for navigation. All requests and present-day inventory are simulated.

## Try the demo

Open **FrostLink.html** in Microsoft Edge or Chrome in a normal browser window. The release includes the standalone file. It bundles the Cedar WebAssembly engine, Leaflet, data and map. You do not need an AWS account, server or internet connection for dispatch. Browser storage and WebAssembly must be enabled. Each browser profile keeps its own data. To begin another exercise, click **Demo mode → Start a fresh demo shift**. Existing shifts stay in that browser. If confirmations expire, start a fresh shift or use **Shelters → Details** to simulate a new report.

1. Open **Find shelter** on the urgent Old Delhi Railway Station request. Fatehpuri Station is closer, but its simulated report is more than 30 minutes old. Inspect **Why this match?** and **excluded by Cedar**.
2. Reserve two beds. In **Reserved → Manage**, release them to return to the pending queue, or confirm arrival to leave the spaces occupied. Check **Activity**.
3. Open **Conflict test → Run simultaneous requests**. Two independent requests attempt to take the only free place at Yamuna Bazar. One succeeds. The other is shown a different eligible shelter. This runs in isolated test data.
4. In **New request → Fill from a phrase or voice**, try a phrase below. Press **Fill fields** and check every value before saving. The parser recognizes a small vocabulary and cannot reliably interpret negation. Priority is always subject to manual review.

| Example | Expected fields |
| --- | --- |
| Two people near Red Fort, step-free entry | Red Fort, 2, step-free |
| लाल किला के पास तीन लोग परिवार | Red Fort, 3, family |
| செங்கோட்டை அருகில் இரண்டு பேர் குடும்பம் | Red Fort, 2, family |

Optional speech input uses browser speech recognition when supported. It may send audio to the browser vendor. Use fictional examples only. The app stores structured fields, no audio or phrase text. No Amazon Transcribe or Bedrock deployment is claimed.

## Run from source

Use Node.js 24. Install dependencies from npm. No AWS credentials are needed.

```sh
npm ci
npm test
npm run build
npm start
```

Open http://127.0.0.1:4173. The Node version is local to the computer. It has its own SQLite database, separate from the standalone browser version. Do not expose this development server to the public internet. Authentication, staff authorization, government integration, data retention controls and operational validation would be required before a real deployment.

## AWS integration and matching

The [Cedar policy language](https://www.cedarpolicy.com/) is the AWS open-source component. The [Winter Hacks brief](https://www.wemakedevs.org/aws/winter) explicitly lists Cedar. The actual engine is @cedar-policy/cedar-wasm 4.12.0, used in both builds. The dispatcher role is fixed for this simulation. In reserve.cedar, a single permit rule requires a pending request, enough places, a report under 30 minutes old, and any required family space or step-free entry. Missing reports have an age of −1 and fail the policy. No policy match means denial. Cedar is a policy evaluator, not a machine learning model.

Only allowed candidates are scored. Each gets 30 × min(1, free / (people + 4)) for capacity, 25 × (1 − age / 30) for freshness, 25 / (1 + distance in km / 2) for proximity, and 20 for meeting all requirements. The last component is constant among eligible candidates. Ties on rounded total go to the nearer shelter. These are illustrative weights, without field validation. Distance is straight-line Haversine distance. The nearest baseline can be compared directly with the chosen match in the seeded example.

The Node API in server.js uses the store.js transaction layer. Each reservation takes a SQLite immediate transaction, reads current data, runs Cedar again, validates request and inventory versions and conditionally decrements beds. The standalone build uses IndexedDB read/write transactions over a single shift record, with the same policy and ranking code. The browser does not provide a trusted boundary for real-world authorization.

## Evidence and credit

- [Delhi Urban Shelter Improvement Board occupancy report](https://www.delhishelterboard.in/occupancy-report/) viewed 18 December 2026. The sample uses facility codes, shortened names, capacities and historical night occupancy on 17 December 2026. The source is a rolling report. No contact details were copied. Free places, facilities, timestamps and pickup points are synthetic. No live government connection or affiliation.
- [Cedar WASM](https://github.com/cedar-policy/cedar), Apache 2.0. The portable build inlines the WebAssembly binary and adapts the web loader for local use. See APACHE-2.0.txt.
- [Leaflet](https://leafletjs.com/), BSD 2-Clause. Its license is embedded in the portable build and in the installed package. The schematic is drawn locally in web/delhi.js.
- AI coding assistance used during development includes ChatGPT and OpenAI Codex for scaffolding, implementation, tests and documentation. The team should review the code and disclose all additional tools used before submission.

The source archive omits Git metadata, local databases and installed packages. Use the original local Git repository to preserve event history when publishing.
