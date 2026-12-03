// Saves a merchant list for every city to public/data/merchants/<city>.json.
// The game uses these files when the live Overpass API is slow or down.
//
//   npm run snapshot                 every city in cities.json
//   npm run snapshot -- tokyo paris  just these cities
//
// Files keep the trimmed OSM elements (not finished merchants), so changing
// price ranges in categories.json never requires re-fetching.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import {
  RADIUS_M,
  countByCategory,
  fetchElements,
  parseMerchants,
  slimElement,
} from "../src/api/overpass.js";

const PAUSE_MS = 5000; // be polite to the shared Overpass servers
const RETRY_PAUSE_MS = 30000;
const HEADERS = { "User-Agent": "osm-merchant-snapshot/1.0 (one-off export)" };

const dataDir = new URL("../public/data/", import.meta.url);
const outDir = new URL("merchants/", dataDir);
const read = (name) => JSON.parse(readFileSync(new URL(name, dataDir), "utf8"));
const config = read("categories.json");
const cities = read("cities.json");

const wanted = process.argv.slice(2);
const unknown = wanted.filter((id) => !cities.some((c) => c.id === id));
if (unknown.length > 0) {
  console.error(`Unknown city: ${unknown.join(", ")}. Known: ${cities.map((c) => c.id).join(", ")}`);
  process.exit(1);
}
const targets = wanted.length > 0 ? cities.filter((c) => wanted.includes(c.id)) : cities;

// One element per line keeps the files small and their git diffs readable.
function toFileText(city, elements) {
  const header = {
    cityId: city.id,
    fetched: new Date().toISOString().slice(0, 10),
    source: "© OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright",
    radiusMeters: RADIUS_M,
  };
  const head = JSON.stringify(header, null, 2).slice(0, -2); // drop the closing "\n}"
  const lines = elements.map((e) => `    ${JSON.stringify(e)}`).join(",\n");
  return `${head},\n  "elements": [\n${lines}\n  ]\n}\n`;
}

async function fetchWithRetry(city) {
  try {
    return await fetchElements(city, config, { timeoutMs: 60000, headers: HEADERS });
  } catch (err) {
    console.log(`  ${err.message}; trying again in ${RETRY_PAUSE_MS / 1000}s`);
    await sleep(RETRY_PAUSE_MS);
    return fetchElements(city, config, { timeoutMs: 60000, headers: HEADERS });
  }
}

mkdirSync(outDir, { recursive: true });
const failed = [];

for (const [i, city] of targets.entries()) {
  if (i > 0) await sleep(PAUSE_MS);
  console.log(`${city.name}…`);
  try {
    const raw = await fetchWithRetry(city);
    const elements = raw
      .map((e) => slimElement(e, config))
      .sort((a, b) => a.type.localeCompare(b.type) || a.id - b.id);
    writeFileSync(new URL(`${city.id}.json`, outDir), toFileText(city, elements));

    const merchants = parseMerchants(elements, config);
    const counts = countByCategory(merchants, config);
    const summary = Object.entries(counts)
      .filter(([category]) => category !== "flights")
      .map(([category, n]) => `${category} ${n}`)
      .join(", ");
    const empty = Object.entries(counts)
      .filter(([category, n]) => n === 0 && category !== "flights")
      .map(([category]) => category);
    console.log(`  ${merchants.length} merchants: ${summary}`);
    if (empty.length > 0) console.log(`  (generic names will stand in for: ${empty.join(", ")})`);
  } catch (err) {
    console.log(`  failed: ${err.message}. Kept any existing file.`);
    failed.push(city.id);
  }
}

if (failed.length > 0) {
  console.log(`\nFailed: ${failed.join(" ")}. Re-run with: npm run snapshot -- ${failed.join(" ")}`);
  process.exit(1);
}
console.log(`\nSaved ${targets.length} cities to public/data/merchants/.`);
