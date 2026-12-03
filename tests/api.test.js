// The browser-side API modules, with fetch stubbed: every failure must end
// in usable data, never an error. Runs in Node, where sessionStorage doesn't
// exist, which also checks that storage failures are harmless.
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getMerchants } from "../src/api/merchants.js";
import { getRates } from "../src/api/rates.js";
import { getCitySummary } from "../src/api/wiki.js";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url)));
const config = read("../public/data/categories.json");
const ratesFallback = read("../public/data/rates-fallback.json");
const stlSnapshot = read("../public/data/merchants/st-louis.json");

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

// routes: [[substring, () => Response | throw]]; anything else is a 404.
function stubFetch(routes) {
  globalThis.fetch = async (url) => {
    for (const [match, respond] of routes) if (String(url).includes(match)) return respond();
    return new Response("not found", { status: 404 });
  };
}
const down = () => new Response("down", { status: 502 });
const city = (id) => ({ id, name: id, lat: 38.627, lon: -90.199, currency: "USD" });

test("merchants: Overpass down -> the snapshot", async () => {
  stubFetch([
    ["merchants/st-louis.json", () => Response.json(stlSnapshot)],
    ["interpreter", down],
  ]);
  const { merchants, source } = await getMerchants(city("st-louis"), config);
  assert.equal(source, "snapshot");
  assert.ok(merchants.some((m) => m.name === "Schnucks"));
});

test("merchants: live answer with thin categories is topped up from the snapshot", async () => {
  stubFetch([
    ["merchants/st-louis.json", () => Response.json(stlSnapshot)],
    ["interpreter", () => Response.json({ elements: [{ type: "node", id: 1, tags: { name: "Live Cafe", amenity: "cafe" } }] })],
  ]);
  const { merchants, source } = await getMerchants({ ...city("st-louis"), lat: 1 }, config, {});
  assert.equal(source, "live");
  assert.ok(merchants.some((m) => m.name === "Live Cafe"));
  assert.ok(merchants.some((m) => m.name === "Schnucks")); // groceries borrowed
});

test("merchants: no live data and no snapshot -> generic names", async () => {
  stubFetch([["interpreter", down]]);
  assert.deepEqual(await getMerchants(city("here"), config), { merchants: [], source: "generic" });
});

test("merchants: challenge games never call Overpass", async () => {
  let calledOverpass = false;
  stubFetch([
    ["merchants/st-louis.json", () => Response.json(stlSnapshot)],
    ["interpreter", () => ((calledOverpass = true), down())],
  ]);
  const { source } = await getMerchants({ ...city("st-louis"), lat: 2 }, config, { snapshotOnly: true });
  assert.equal(source, "snapshot");
  assert.equal(calledOverpass, false);
});

test("rates: Frankfurter down -> bundled rates with their date", async () => {
  stubFetch([["frankfurter", down]]);
  const rates = await getRates(["USD", "JPY", "EUR"], ratesFallback);
  assert.equal(rates.live, false);
  assert.equal(rates.date, ratesFallback.date);
  assert.equal(rates.rates.JPY, ratesFallback.rates.JPY);
  assert.equal(rates.rates.USD, 1);
});

test("wiki: failure -> null (type-only postcard)", async () => {
  stubFetch([["wikipedia", down]]);
  assert.equal(await getCitySummary("Nowhere_Special"), null);
  assert.equal(await getCitySummary(null), null);
});

test("wiki: summary fields", async () => {
  stubFetch([
    ["wikipedia", () => Response.json({
      title: "Paris", extract: "Paris is the capital of France.",
      thumbnail: { source: "https://img.test/p.jpg" },
      content_urls: { desktop: { page: "https://en.wikipedia.org/wiki/Paris" } },
    })],
  ]);
  assert.deepEqual(await getCitySummary("Paris"), {
    title: "Paris", extract: "Paris is the capital of France.",
    image: "https://img.test/p.jpg", url: "https://en.wikipedia.org/wiki/Paris",
  });
});
