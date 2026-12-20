# FrostLink 1.0.0 | Map guide

## Begin at the shelter network

Open FrostLink.html in Edge. The portal starts at the network map. Select a city and try **Tour**. Pause on an area, step forward or back, then select **Show listings**. Selecting a cluster narrows the directory to its members. Search and filters also change the map. Reset the selection to recover the full list. **Density** shows how listings are distributed. It cannot show who needs help or what is available.

| City | Directory | Placed on the map | How to read the markers |
|---|---:|---:|---|
| Delhi | 383 | 164 | Board reference positions. Search the other 219 by name or code. |
| Chennai | 55 | 55 | Representative points inside 39 municipal wards. Listings can share a ward. |
| Surat | 7 | 7 | Approximate locality positions in five selected zones. |
| Total | 445 | 226 | Several entries can share the same point. |

A highlighted staff check can include a pause or a full site. Open the record to inspect the status and count. A report expires after 30 minutes. Confirm the address, current intake, and acceptance directly with the responsible operator before acting. Do not navigate to a map marker. No live vacancy connection or emergency-service integration has been established. Delhi has the local reservation workflow. Chennai and Surat have directory search and staff checks. Offline installations are independent.

Choose **Delhi replay** for the seven-night historical view or **Delhi dispatch** for the operational interface. Use the separate practice shift for simulations. The help panel does not dispatch a crew. Keep all real personal data out of this prototype.

## Cartography and licensing

The release includes 128 reduced zoom-12 vector tiles from [OpenFreeMap](https://openfreemap.org/) in the [OpenMapTiles](https://openmaptiles.org/) schema. The capture uses the 20261214_190122_pt snapshot. There are 56 tiles each for Delhi and Chennai and 16 for Surat. Street, rail, green-space and water layers cover the selected windows. Boundaries of the downloaded window may cut off outlying areas. These are static map extracts.

The separate derived database in web/streets.js is made available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Each city payload is base64-encoded gzip JSON containing the projected bounds, labels, and tile paths. The renderer draws only the visible layers. The source and transformation scripts ship with this release.

The [DataMeet community Chennai ward boundaries](https://github.com/datameet/Municipal_Spatial_Data/blob/master/Chennai/Wards.geojson) supplied the polygons for web/wards.js. This adapted point set is distributed separately under [CC BY-SA 2.5 India](https://creativecommons.org/licenses/by-sa/2.5/in/). We calculated interior points along polygon scan lines and use the numeric portion of the listed ward, including 114 for 114-A. Ward boundaries can change.

Surat references use [Katargam](https://en.wikipedia.org/wiki/Katargam), [Rander](https://en.wikipedia.org/wiki/Rander), [Mora Bhagal](https://housing.com/pin-code/morabhagal-surat-pin-code-395005), [Althan](https://www.geocords.com/place/althan-surat-gujarat-india-27178/), [Bhestan](https://en.wikipedia.org/wiki/Bhestan), [Umarwada](https://housing.com/pin-code/umarwada-surat-pin-code-393001) and [Magob](https://housing.com/pin-code/magob-surat-pin-code-395010/). The municipal sources are separate from these geographic references. See [regional data notes](REGIONAL.md).

## Reproduction and checks

No online map request is necessary to use the packaged file. To regenerate the geographic assets using Node 24, run the following from the source root. Refresh may select newer source data. Compare results and review attribution before replacing a release.

```sh
cd tools/maps
npm ci --ignore-scripts
npm run refresh
node --use-system-ca wards.mjs
cd ../..
node build.js
node --test
```

The release suite passed 70 tests, including the three compressed maps, coordinate coverage, grouping, embedded assets, Cedar decisions, conditional writes and HTTP conflict handling. The deployment test uses a simulated DynamoDB adapter. The private cloud stack is separate. Read [private AWS review](PRIVATE_AWS.md) before preparing a cloud exercise.

The narrated city walkthrough uses a separate presentation layout with the application's geographic renderer, charts made from archived reports, the model outputs and a fresh in-memory dispatch exercise. Synthetic narration accompanies the demonstration. No real resident records were entered.
