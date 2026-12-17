// Dealing the year: seeded randomness, which city each month is in, and the
// purchases dealt each month. Pure functions: the same seed and the same
// inputs always deal the same year.
//
// `config` is public/data/categories.json. `merchants` is a list of
// { name, category, usd? } for one city (from Overpass or the snapshot).

import { dollarsToCents, localToUsdCents, roundLocal } from "./money.js";
import { MONTHS } from "./rules.js";
import { storyKey, storyLines } from "./stories.js";

// ---- Seeds and random numbers ------------------------------------------

// FNV-1a: turns any string into a 32-bit number.
export function hashString(str) {
  let h = 0x811c9dc5;
  for (const ch of str) {
    h ^= ch.codePointAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(numericSeed) {
  const next = mulberry32(numericSeed);
  const rng = {
    next,
    int: (n) => Math.floor(next() * n), // 0 .. n-1
    between: (min, max) => min + next() * (max - min),
    pick: (list) => list[rng.int(list.length)],
    shuffle(list) {
      const out = [...list];
      for (let i = out.length - 1; i > 0; i--) {
        const j = rng.int(i + 1);
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    // weights: { key: weight }; keys with weight 0 are never picked.
    weighted(weights) {
      const entries = Object.entries(weights).filter(([, w]) => w > 0);
      const total = entries.reduce((sum, [, w]) => sum + w, 0);
      let r = next() * total;
      for (const [key, w] of entries) {
        r -= w;
        if (r < 0) return key;
      }
      return entries[entries.length - 1][0];
    },
  };
  return rng;
}

// Seeds are short strings so they can live in a URL (?seed=k3x9q2).
const SEED_PATTERN = /^[a-z0-9-]{1,32}$/;

// Returns a clean seed, or null if the value can't be used.
export function parseSeed(value) {
  if (typeof value !== "string") return null;
  const seed = value.trim().toLowerCase();
  return SEED_PATTERN.test(seed) ? seed : null;
}

export function randomSeed() {
  const n =
    globalThis.crypto?.getRandomValues?.(new Uint32Array(1))[0] ??
    Math.floor(Math.random() * 2 ** 32);
  return n.toString(36).padStart(6, "0").slice(-6);
}

// Each part of the year gets its own stream, so dealing month 7 never
// depends on how many random numbers month 6 used.
export function streamFor(seed, label) {
  return makeRng(hashString(`${seed}:${label}`));
}

// ---- The year's itinerary ----------------------------------------------

// home: a city object (or the player's location shaped like one).
// cities: cities.json. Returns 12 entries of { month, cityId, role }.
// Trips land in months 2-12 (never month 1), and at least one is abroad.
export function planYear(seed, home, cities, tripCount = 4) {
  const rng = streamFor(seed, "year");
  const pool = cities.filter((c) => c.id !== home.id);
  const trips = rng.shuffle(pool).slice(0, tripCount);

  const abroad = pool.filter((c) => c.currency !== "USD");
  if (abroad.length > 0 && !trips.some((c) => c.currency !== "USD")) {
    trips[trips.length - 1] = rng.pick(abroad);
  }

  const months = Array.from({ length: MONTHS - 1 }, (_, i) => i + 1);
  const tripMonths = rng
    .shuffle(months)
    .slice(0, trips.length)
    .sort((a, b) => a - b);

  return Array.from({ length: MONTHS }, (_, month) => {
    const i = tripMonths.indexOf(month);
    return i === -1
      ? { month, cityId: home.id, role: "home" }
      : { month, cityId: trips[i].id, role: "trip" };
  });
}

// ---- Merchants ---------------------------------------------------------

// Map an OpenStreetMap element's tags to a game category, using the
// ordered `osm` rules in categories.json. Returns { category, kind, usd,
// weight? } or null; kind is the tag's value ("cafe"), for the purchase's story.
export function categoryForTags(tags, config) {
  for (const rule of config.osm) {
    if (tags?.[rule.key] === rule.value) {
      return { category: rule.category, kind: rule.value, usd: rule.usd, ...(rule.weight ? { weight: rule.weight } : {}) };
    }
  }
  return null;
}

// The game shows every name in English (or at least in Latin letters):
// a place's own name if it's written that way, else its English or
// romanized name from OSM. A place with neither is skipped.
export const ENGLISH_NAME_TAGS = ["name:en", "brand:en", "name:ja-Latn", "name:ja_rm", "name:ko-Latn", "name:ko_rm"];
const LATIN_TEXT = /^[\p{Script=Latin}\p{N}\p{P}\p{S}\p{Zs}\p{M}]+$/u;

export function englishName(tags) {
  for (const key of ["name", ...ENGLISH_NAME_TAGS]) {
    const value = tags?.[key]?.trim();
    if (value && LATIN_TEXT.test(value)) return value;
  }
  return null;
}

// Turn one Overpass element into a merchant, or null if it's unusable.
export function toMerchant(element, config) {
  if (!element.tags?.name?.trim()) return null;
  const name = englishName(element.tags);
  if (!name) return null;
  const match = categoryForTags(element.tags, config);
  if (!match) return null;
  return { id: `${element.type}/${element.id}`, name, ...match };
}

// ---- Purchases ---------------------------------------------------------

function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// A round-trip ticket, bought at home in USD, priced by distance.
function flightPurchase(rng, { month, home, city, config }) {
  const { baseUsd, perKmUsd, spread } = config.flight;
  const km = distanceKm(home, city);
  const usd = Math.round((baseUsd + perKmUsd * km) * (1 + spread * (2 * rng.next() - 1)));
  return {
    month,
    cityId: city.id,
    merchant: `Flight to ${city.name}`,
    destination: city.name,
    category: "flights",
    currency: "USD",
    local: usd,
    usdCents: dollarsToCents(usd),
  };
}

// r in [0, 1) -> an item, each as likely as its weight (default 1).
function pickWeighted(list, r) {
  const total = list.reduce((sum, m) => sum + (m.weight ?? 1), 0);
  let x = r * total;
  for (const m of list) {
    x -= m.weight ?? 1;
    if (x < 0) return m;
  }
  return list[list.length - 1];
}

function shopPurchase(rng, { month, city, category, merchants, config, rate }) {
  const pool = merchants.filter((m) => m.category === category);
  const fallback = config.fallbackNames[category] ?? [config.categories[category].label];
  // Always draw exactly once for the name, whichever list it comes from,
  // so live and snapshot merchant lists deal the same amounts.
  const r = rng.next();
  const merchant = pool.length > 0 ? pickWeighted(pool, r) : null;
  const name = merchant?.name ?? fallback[Math.floor(r * fallback.length)];

  const [min, max] = merchant?.usd ?? config.categories[category].usd;
  const currency = city.currency;
  const local = roundLocal(rng.between(min, max) * rate, currency);
  return {
    month,
    cityId: city.id,
    merchant: name,
    ...(merchant?.kind ? { kind: merchant.kind } : {}),
    category,
    currency,
    local,
    usdCents: localToUsdCents(local, rate),
  };
}

// How much a category's weight drops each time it's dealt in a month, so a
// month spreads across more kinds of spending instead of repeating one.
export const REPEAT_DAMPING = 0.35;

// This month's mix: the role's mix with each weight nudged up or down
// (0.6x to 1.4x), so no two months lean the same way.
function monthMix(rng, mix) {
  return Object.fromEntries(Object.entries(mix).map(([category, w]) => [category, w * rng.between(0.6, 1.4)]));
}

// Deal one month's purchases.
//   seed, month, role ("home" | "trip" | "quick"), city, home: as from planYear
//   destination: for "quick", the city the month's flight goes to
//   merchants: that city's merchant list
//   rate: local currency per 1 USD (1 for USD cities)
// A trip month opens with the flight, then the hotel stay. A quick month
// opens with a flight to `destination`.
export function dealMonth({ seed, month, role, city, home, destination, merchants, config, rate = 1, count = 6 }) {
  const rng = streamFor(seed, `month-${month}`);
  const ctx = { month, city, merchants, config, rate };
  const purchases = [];

  if (role === "trip") {
    purchases.push(flightPurchase(rng, { month, home, city, config }));
    purchases.push(shopPurchase(rng, { ...ctx, category: "hotels" }));
  } else if (role === "quick" && destination) {
    purchases.push(flightPurchase(rng, { month, home, city: destination, config }));
  }
  const mix = monthMix(rng, config.mixes[role]);
  while (purchases.length < count) {
    const category = rng.weighted(mix);
    mix[category] *= REPEAT_DAMPING;
    purchases.push(shopPurchase(rng, { ...ctx, category }));
  }

  // A story for each purchase, from its own random stream so it never
  // changes what's dealt. Each list is shuffled once a month and dealt in
  // order, so no line repeats within the month.
  const storyRng = streamFor(seed, `stories-${month}`);
  const decks = {};
  const next = {};
  return purchases.map((p, i) => {
    const key = storyKey(p, role);
    const lines = key ? storyLines(key) : [];
    let story;
    if (lines.length > 0) {
      decks[key] ??= storyRng.shuffle(lines);
      next[key] = (next[key] ?? 0) + 1;
      story = decks[key][(next[key] - 1) % lines.length];
    }
    return { id: `m${month + 1}-${i + 1}`, ...p, ...(story ? { story } : {}) };
  });
}
