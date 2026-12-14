// Offline tests: fetch is replaced with a stub, so nothing touches the network.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildQuery,
  countByCategory,
  fetchElements,
  parseMerchants,
  slimElement,
} from "../src/api/overpass.js";

const config = JSON.parse(readFileSync(new URL("../public/data/categories.json", import.meta.url)));
const tokyo = { id: "tokyo", lat: 35.6905, lon: 139.7 };
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

test("query: one limited statement per OSM rule around the city", () => {
  const q = buildQuery(tokyo, config);
  const lines = q.split("\n");
  assert.equal(lines[0], "[out:json][timeout:25];");
  assert.equal(lines.length, config.osm.length + 1);
  assert.ok(lines.includes('nwr(around:1500,35.6905,139.7)["amenity"="cafe"]["name"];out tags 25;'));
});

test("slimElement keeps only the tags the game reads", () => {
  const raw = {
    type: "way", id: 7, nodes: [1, 2, 3],
    tags: { name: "スーパー", "name:en": "Super Market", shop: "supermarket", opening_hours: "24/7", phone: "x" },
  };
  assert.deepEqual(slimElement(raw, config), {
    type: "way", id: 7, tags: { name: "スーパー", "name:en": "Super Market", shop: "supermarket" },
  });
});

test("parseMerchants drops unnamed and duplicate places and shows names in English", () => {
  const elements = [
    { type: "node", id: 1, tags: { name: "Kaldi's", amenity: "cafe" } },
    { type: "node", id: 2, tags: { name: "kaldi's ", amenity: "cafe" } }, // same chain
    { type: "node", id: 3, tags: { amenity: "cafe" } }, // no name
    { type: "node", id: 4, tags: { name: "Bench", amenity: "bench" } }, // not a shop
    { type: "node", id: 5, tags: { name: "新宿駅", "name:en": "Shinjuku Station", railway: "station" } },
    { type: "node", id: 6, tags: { name: "명동교자", "name:ko-Latn": "Myeongdong Kyoja", amenity: "restaurant" } },
    { type: "node", id: 7, tags: { name: "やよい軒", amenity: "restaurant" } }, // no English name
    { type: "node", id: 8, tags: { name: "Café de Flore", amenity: "cafe" } },
  ];
  const merchants = parseMerchants(elements, config);
  assert.deepEqual(merchants.map((m) => m.name), ["Kaldi's", "Shinjuku Station", "Myeongdong Kyoja", "Café de Flore"]);
  assert.equal(countByCategory(merchants, config).transit, 1);
});

test("fetchElements falls back to the next endpoint", async () => {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(url);
    if (calls.length === 1) return new Response("busy", { status: 429, statusText: "Too Many Requests" });
    return Response.json({ elements: [{ type: "node", id: 1, tags: { name: "A", amenity: "cafe" } }] });
  };
  const elements = await fetchElements(tokyo, config, { endpoints: ["https://a.test", "https://b.test"] });
  assert.deepEqual(calls, ["https://a.test", "https://b.test"]);
  assert.equal(elements.length, 1);
});

test("fetchElements reports the last error when every endpoint fails", async () => {
  globalThis.fetch = async () => new Response("down", { status: 504, statusText: "Gateway Timeout" });
  await assert.rejects(
    fetchElements(tokyo, config, { endpoints: ["https://a.test", "https://b.test"] }),
    { name: "FetchError", status: 504 }
  );
});

test("fetchElements gives up after the timeout", async () => {
  globalThis.fetch = (_, { signal }) =>
    new Promise((_, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
  await assert.rejects(
    fetchElements(tokyo, config, { endpoints: ["https://a.test"], timeoutMs: 50 }),
    /timed out/
  );
});
