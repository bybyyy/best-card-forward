// Real businesses near a city, from OpenStreetMap through the Overpass API.
// Shared by the game (live fetch) and scripts/snapshot.mjs (fallback files),
// so both see the same merchants in the same way.
//
// Map data © OpenStreetMap contributors, available under the ODbL.

import { fetchJSON } from "./fetchJSON.js";
import { ENGLISH_NAME_TAGS, toMerchant } from "../game/deal.js";

export const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

export const RADIUS_M = 1500;
// At most this many places per OSM tag. Without a limit, central Tokyo
// would return thousands of restaurants and nothing else would get a look in.
export const PER_TAG_LIMIT = 25;

// One Overpass statement per rule in categories.json, each with its own
// output limit, so every kind of place gets its share.
export function buildQuery(city, config, { radius = RADIUS_M, perTag = PER_TAG_LIMIT, timeout = 25 } = {}) {
  const around = `around:${radius},${city.lat},${city.lon}`;
  const statements = config.osm.map(
    (rule) => `nwr(${around})["${rule.key}"="${rule.value}"]["name"];out tags ${perTag};`
  );
  return [`[out:json][timeout:${timeout}];`, ...statements].join("\n");
}

// Ask each endpoint in turn; return the raw elements from the first that
// answers. If they all fail, throws one error naming each endpoint's problem.
export async function fetchElements(city, config, { timeoutMs = 8000, signal, headers, endpoints = OVERPASS_ENDPOINTS } = {}) {
  const body = new URLSearchParams({ data: buildQuery(city, config) });
  const errors = [];
  for (const url of endpoints) {
    try {
      const json = await fetchJSON(url, { method: "POST", body, headers, timeoutMs, signal });
      if (!Array.isArray(json.elements)) throw new Error("no elements in response");
      // Overpass reports its own timeouts as HTTP 200 with partial results.
      if (/error/i.test(json.remark ?? "")) throw new Error(`incomplete result (${json.remark})`);
      return json.elements;
    } catch (err) {
      if (signal?.aborted) throw err;
      err.message = `${new URL(url).host}: ${err.message}`;
      errors.push(err);
    }
  }
  // Throw the last error, but say what every endpoint answered.
  const last = errors[errors.length - 1];
  last.message = errors.map((e) => e.message).join("; ");
  throw last;
}

// Keep only what the game uses from an element: its id, name and the tag
// that decides its category. This is what the snapshot files store.
export function slimElement(element, config) {
  const keys = new Set(["name", ...ENGLISH_NAME_TAGS, ...config.osm.map((r) => r.key)]);
  const tags = Object.fromEntries(Object.entries(element.tags ?? {}).filter(([k]) => keys.has(k)));
  return { type: element.type, id: element.id, tags };
}

// Elements -> merchants the dealer can use. Drops anything without a name
// or category, and repeats of the same name in the same category (chains).
export function parseMerchants(elements, config) {
  const seen = new Set();
  const merchants = [];
  for (const element of elements) {
    const merchant = toMerchant(element, config);
    if (!merchant) continue;
    const key = `${merchant.category}|${merchant.name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    merchants.push(merchant);
  }
  return merchants;
}

export function countByCategory(merchants, config) {
  const counts = Object.fromEntries(Object.keys(config.categories).map((c) => [c, 0]));
  for (const m of merchants) counts[m.category] += 1;
  return counts;
}
