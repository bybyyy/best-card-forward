import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  categoryForTags,
  dealMonth,
  makeRng,
  parseSeed,
  planYear,
  toMerchant,
} from "../src/game/deal.js";
import { storyLines, storyText } from "../src/game/stories.js";
import { formatLocal, formatUSD, roundLocal } from "../src/game/money.js";

const readJSON = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const config = readJSON("../public/data/categories.json");
const cities = readJSON("../public/data/cities.json");
const city = (id) => cities.find((c) => c.id === id);
const home = city("st-louis");

const tokyoMerchants = [
  { name: "Ramen Hayato", category: "dining", usd: [8, 16] },
  { name: "Shinjuku Station", category: "transit", usd: [2, 15] },
];

test("money: local rounding and formatting", () => {
  assert.equal(roundLocal(1234.4, "JPY"), 1230);
  assert.equal(roundLocal(12.33, "EUR"), 12.35);
  assert.equal(roundLocal(18234, "KRW"), 18200);
  assert.equal(roundLocal(0.2, "JPY"), 10); // never rounds down to zero
  assert.equal(formatUSD(123456), "$1,234.56");
  assert.equal(formatLocal(1230, "JPY"), "¥1,230");
});

test("seeds: only short URL-safe strings are accepted", () => {
  assert.equal(parseSeed(" K3X9Q2 "), "k3x9q2");
  assert.equal(parseSeed("<script>"), null);
  assert.equal(parseSeed(""), null);
  assert.equal(parseSeed(42), null);
});

test("rng is repeatable", () => {
  const a = makeRng(7);
  const b = makeRng(7);
  const draws = (r) => Array.from({ length: 5 }, () => r.next());
  assert.deepEqual(draws(a), draws(b));
});

test("the year: 8 home months, 4 trips, at least one abroad, never in month 1", () => {
  for (const seed of ["a", "b", "c", "d", "e", "spring-break"]) {
    const year = planYear(seed, home, cities);
    const trips = year.filter((m) => m.role === "trip");
    assert.equal(year.length, 12);
    assert.equal(trips.length, 4);
    assert.equal(year[0].role, "home");
    assert.equal(new Set(trips.map((t) => t.cityId)).size, 4);
    assert.ok(trips.some((t) => city(t.cityId).currency !== "USD"), `seed ${seed}`);
  }
  assert.deepEqual(planYear("same", home, cities), planYear("same", home, cities));
});

test("a trip month: flight first, then the hotel, amounts in local money", () => {
  const args = {
    seed: "k3x9q2", month: 4, role: "trip", city: city("tokyo"), home,
    merchants: tokyoMerchants, config, rate: 150,
  };
  const deal = dealMonth(args);
  assert.equal(deal.length, 6);
  assert.deepEqual(dealMonth(args), deal); // same seed, same purchases

  const [flight, hotel, ...rest] = deal;
  assert.equal(flight.merchant, "Flight to Tokyo");
  assert.equal(flight.currency, "USD");
  // ~10,400 km: 90 + 0.075 x 10,400 ≈ $870, give or take 15%.
  assert.ok(flight.usdCents > 73000 && flight.usdCents < 101000, flight.usdCents);

  assert.equal(hotel.category, "hotels");
  assert.ok(config.fallbackNames.hotels.includes(hotel.merchant)); // no hotel in our list

  for (const p of [hotel, ...rest]) {
    assert.equal(p.currency, "JPY");
    assert.equal(p.local % 10, 0); // yen prices end in 0
    assert.equal(p.usdCents, Math.round((p.local / 150) * 100));
    if (p.category === "dining") assert.equal(p.merchant, "Ramen Hayato");
  }
  assert.deepEqual(deal.map((p) => p.id), ["m5-1", "m5-2", "m5-3", "m5-4", "m5-5", "m5-6"]);
});

test("a home month never deals flights or hotels", () => {
  for (let month = 0; month < 12; month++) {
    const deal = dealMonth({ seed: "x", month, role: "home", city: home, home, merchants: [], config });
    assert.ok(deal.every((p) => p.category !== "flights" && p.category !== "hotels"));
    assert.ok(deal.every((p) => p.currency === "USD" && Number.isInteger(p.usdCents)));
  }
});

test("live and snapshot merchant lists deal the same categories and amounts", () => {
  const base = { seed: "q", month: 2, role: "home", city: home, home, config };
  const withNone = dealMonth({ ...base, merchants: [] });
  const withSome = dealMonth({
    ...base,
    merchants: [{ name: "Blueberry Hill", category: "dining" }],
  });
  assert.deepEqual(
    withNone.map((p) => p.category),
    withSome.map((p) => p.category)
  );
});

test("weighted merchants: the supermarket gets most of the grocery runs", () => {
  const merchants = [
    { name: "Big Store", category: "groceries", usd: [60, 220], weight: 4 },
    { name: "Corner A", category: "groceries", usd: [4, 25] },
    { name: "Corner B", category: "groceries", usd: [4, 25] },
  ];
  let big = 0;
  let total = 0;
  for (let month = 0; month < 12; month++) {
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      const deal = dealMonth({ seed, month, role: "home", city: home, home, merchants, config });
      for (const p of deal.filter((p) => p.category === "groceries")) {
        total += 1;
        if (p.merchant === "Big Store") big += 1;
      }
    }
  }
  // Expected share 4 / 6 = 67%.
  assert.ok(big / total > 0.55 && big / total < 0.8, `${big}/${total}`);
  assert.equal(categoryForTags({ shop: "supermarket" }, config).weight, 4);
});

test("OpenStreetMap tags map to categories", () => {
  assert.equal(categoryForTags({ amenity: "cafe" }, config).category, "dining");
  assert.equal(categoryForTags({ shop: "supermarket" }, config).category, "groceries");
  assert.equal(categoryForTags({ amenity: "bench" }, config), null);
  assert.deepEqual(
    toMerchant({ type: "node", id: 1, tags: { name: "Kaldi's", amenity: "cafe" } }, config),
    { id: "node/1", name: "Kaldi's", category: "dining", kind: "cafe", usd: [4, 14] }
  );
  assert.equal(toMerchant({ type: "node", id: 2, tags: { amenity: "cafe" } }, config), null);
});

test("every purchase gets a story that fits its place, with no repeats in a month", () => {
  const merchants = [
    { name: "Kaldi's", category: "dining", kind: "cafe", usd: [4, 14] },
    { name: "Schnucks", category: "groceries", kind: "supermarket", usd: [60, 220] },
  ];
  const deal = dealMonth({
    seed: "story", month: 3, role: "quick", city: home, home, destination: city("chicago"),
    merchants, config, count: 12,
  });
  for (const p of deal) assert.ok(p.story, `${p.id} ${p.category} has no story`);
  assert.equal(deal[0].category, "flights");
  assert.match(storyText(deal[0]), /Chicago/);
  for (const p of deal.filter((p) => p.merchant === "Kaldi's")) {
    assert.ok(storyLines("cafe").includes(p.story), "a cafe gets a cafe line");
  }
  // Same kind of place twice in a month: two different lines.
  const byKey = {};
  for (const p of deal) (byKey[p.kind ?? p.category] ??= []).push(p.story);
  for (const [key, stories] of Object.entries(byKey)) {
    const distinct = new Set(stories).size;
    assert.ok(distinct === stories.length || stories.length > storyLines(key).length, `${key} repeats a line`);
  }
  // Stories come from their own stream: the purchases themselves don't change.
  const strip = (d) => d.map(({ story, ...p }) => p);
  assert.deepEqual(strip(deal), strip(dealMonth({ seed: "story", month: 3, role: "quick", city: home, home, destination: city("chicago"), merchants, config, count: 12 })));
});
