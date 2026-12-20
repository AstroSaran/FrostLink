# FrostLink

**Winter shelter coordination for outreach teams** · Team Codezilla · Winter Hacks 2026

A family needs two beds. The nearest shelter reported 76 minutes ago. FrostLink checks suitability and how recent each report is before a dispatcher can reserve space. It can also consider a queue together so a solo traveller does not accidentally take the last space in a family room.

## Run locally

Install Node.js 24 and FFmpeg with libx264. Run these commands from the repository root. The second command renders the silent 12-second Delhi backdrop from the included poster. The source distribution keeps generated videos and private shift databases out of Git.

```sh
npm ci --ignore-scripts
node qa/rain.cjs ffmpeg web/delhi-night.jpg web/delhi-night.mp4
node build.js
node --test
```

Open **FrostLink.html** in a recent Edge or Chrome browser for the portable version. IndexedDB keeps its records in that browser. For the desktop API and a separate SQLite database, use **npm start** or double-click **Start-FrostLink.cmd** on Windows. The launcher opens a single-use local session at 127.0.0.1 on port 4173. Keep its console open. Use only fictional cases.

## Try a shift

1. Switch among Delhi, Chennai and Surat. Select **Tour**, pause and show the listings in that area. The 445 records include 164 Delhi map references, 55 Chennai ward references and seven Surat locality references. The remaining 219 Delhi listings are searchable without a pin.
2. Open **Delhi replay**. Compare reporting coverage before interpreting a change in occupancy. The seven-night archive covers 12–18 December 2026. It is an historical snapshot. Neither the counts nor the follow-up model predict vacancies.
3. Enter **Delhi dispatch**. Choose **Field desk** and start a fresh demo shift. The practice desk uses simulated crews, requests and availability. Review the intake suggestion for “two near laal qila”. Check the reason for a stale match and plan several groups together.
4. Try the four-bed example and the simultaneous last-bed test. They use isolated stock. Each hold must pass the Cedar policy again when the write commits. A staff report expires after 30 minutes.

## Evidence

| Component | What was checked |
|---|---|
| AWS open source | Cedar 4.12.0 runs locally through WebAssembly. See [reserve.cedar](reserve.cedar) and [policy.js](policy.js). |
| Inventory | In the simultaneous HTTP test one write succeeded and the competing write returned 409. Independent offline installations cannot coordinate with one another. |
| Landmark suggestion | On 70 authored test examples the default model suggested 44 known places correctly and rejected 20 unknowns. Six known cases required manual selection. |
| Reporting risk | One held-out night, 383 sites. Ranking AUC of 0.816 against 0.769 for repeating the previous status. Both classified 316 correctly. Treat this as exploratory. |
| Tests | 70 Node tests passed on the Windows release. The staged cloud check uses a local DynamoDB substitute. |

Review the [map and license guide](docs/MAPS.md), [regional sources](docs/REGIONAL.md), [model report](docs/MODEL.md), [schema and API](docs/ENGINEERING.md) and [private deployment design](docs/PRIVATE_AWS.md). A live AWS deployment is not claimed.

## Scope and attribution

This is a working local prototype. Delhi supports simulated dispatch and local holds. Chennai and Surat support the directory and operator reports. Map references can be approximate. A staff check requires direct confirmation. No live free-bed feed, agency authorization, emergency integration or government endorsement is implied.

The Delhi Urban Shelter Improvement Board, Greater Chennai Corporation and Surat Municipal Corporation supplied publicly reported facts. Verify rights and freshness with the publishers before reuse. Geographic sources include OpenStreetMap contributors via OpenFreeMap and OpenMapTiles under ODbL, DataMeet India under CC BY-SA 2.5 India and [Delhi district geometry](docs/DELHI_MAP_LICENSE.txt). Cedar uses Apache 2.0 and Leaflet uses BSD 2-Clause.

We used ChatGPT and OpenAI Codex for design, development, synthetic language examples, debugging, tests, documentation and demonstration preparation. The Delhi backdrop uses an AI-generated illustration with programmatic rain and mist. The demonstration uses synthetic narration. The city walkthrough presents the application renderer and local test results in a separate visual layout.

The public source packages work built on December 17–20. Publication and documentation took place during the extended submission window. The repository update does not submit a competition entry.
