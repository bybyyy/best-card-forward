// Merchants for a city: live from Overpass when it answers within
// LIVE_WAIT_MS, otherwise the bundled snapshot. Never fails.
//
// Results are kept per city for the session (in memory and in
// sessionStorage), so prefetching the next month's city while this month
// is played means the player never waits on Overpass.
import { dataUrl } from "./data.js";
import { fetchJSON } from "./fetchJSON.js";
import { fetchElements, parseMerchants, slimElement } from "./overpass.js";
import { session } from "./storage.js";

const LIVE_WAIT_MS = 8000;
const MIN_PER_CATEGORY = 3; // fewer live places than this: top up from the snapshot

const loads = new Map();

// options.snapshotOnly: skip the live API (shared-seed challenges use this
// so everyone gets exactly the same year).
// Resolves to { merchants, source: "live" | "snapshot" | "generic" }.
export function getMerchants(city, config, { snapshotOnly = false } = {}) {
  // Coordinates are part of the key: "my neighborhood" keeps its id as the player moves.
  const key = `${city.id}@${city.lat},${city.lon}|${snapshotOnly ? "snapshot" : "live"}`;
  if (!loads.has(key)) loads.set(key, load(city, config, snapshotOnly, () => loads.delete(key)));
  return loads.get(key);
}

async function loadSnapshot(city, config) {
  try {
    const file = await fetchJSON(dataUrl(`merchants/${city.id}.json`), { timeoutMs: 10000 });
    return parseMerchants(file.elements, config);
  } catch {
    return null; // e.g. "my neighborhood" has no snapshot
  }
}

// Live elements for a city, from this session's cache or from Overpass.
// Keeps running after we stop waiting, so a slow answer still gets cached.
function liveElements(city, config) {
  const cacheKey = `bcf:live:${city.id}:${city.lat},${city.lon}`;
  const cached = session.get(cacheKey);
  if (cached) return Promise.resolve(cached);
  return fetchElements(city, config, { timeoutMs: 15000 }).then((elements) => {
    const slim = elements.map((e) => slimElement(e, config));
    session.set(cacheKey, slim);
    return slim;
  });
}


// forget(): drop this result from the memo, so the next request for the
// city uses the live answer that arrived after we stopped waiting.
async function load(city, config, snapshotOnly, forget) {
  const snapshotPromise = loadSnapshot(city, config);

  let live = null;
  if (!snapshotOnly) {
    const fetching = liveElements(city, config).catch(() => null);
    let timer;
    const giveUp = new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), LIVE_WAIT_MS);
    });
    live = await Promise.race([fetching, giveUp]);
    clearTimeout(timer);
    if (!live) fetching.then((late) => late && forget());
  }
  const snapshot = await snapshotPromise;

  if (live) {
    const merchants = parseMerchants(live, config);
    if (snapshot) {
      // Thin category live? Borrow from the snapshot (no repeats).
      const names = new Set(merchants.map((m) => `${m.category}|${m.name}`));
      for (const category of Object.keys(config.categories)) {
        if (merchants.filter((m) => m.category === category).length >= MIN_PER_CATEGORY) continue;
        for (const m of snapshot) {
          if (m.category === category && !names.has(`${m.category}|${m.name}`)) merchants.push(m);
        }
      }
    }
    if (merchants.length > 0) return { merchants, source: "live" };
  }
  if (snapshot && snapshot.length > 0) return { merchants: snapshot, source: "snapshot" };
  return { merchants: [], source: "generic" };
}
