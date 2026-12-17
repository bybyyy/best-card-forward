// Balance check for the deck: deal many years, play random legal wallets
// with a "pay with whichever card is best right now" player, and report how
// each card does. Run with: npm run balance [-- wallets seeds]
//
// Uses each city's snapshot from public/data/merchants/ (npm run snapshot),
// or one stand-in merchant per OpenStreetMap rule for a city without one,
// and fixed approximate exchange rates: only categories and amounts matter.
import { existsSync, readFileSync } from "node:fs";
import { parseMerchants } from "../src/api/overpass.js";
import { dealMonth, makeRng, planYear } from "../src/game/deal.js";
import { bestQuote, baselineCents, simulateYear, verdictFor } from "../src/game/hindsight.js";
import { cardValue } from "../src/game/rules.js";

import { FEE_BUDGET as BUDGET, MAX_CARDS, MIN_CARDS } from "../src/game/draft.js";
const SIZES = Array.from({ length: MAX_CARDS - MIN_CARDS + 1 }, (_, i) => MIN_CARDS + i);
const RATES = { USD: 1, CAD: 1.37, MXN: 18, GBP: 0.78, EUR: 0.92, JPY: 150, KRW: 1380 };

const [walletCount = 1500, seedCount = 30] = process.argv.slice(2).map(Number);
const read = (name) => JSON.parse(readFileSync(new URL(`../public/data/${name}`, import.meta.url), "utf8"));
const cards = read("cards.json");
const config = read("categories.json");
const cities = read("cities.json");
const home = cities.find((c) => c.id === "st-louis");
const standIns = config.osm.map((r) => ({ name: r.value, category: r.category, usd: r.usd }));
const merchantsFor = Object.fromEntries(
  cities.map((city) => {
    const file = new URL(`../public/data/merchants/${city.id}.json`, import.meta.url);
    if (!existsSync(file)) return [city.id, standIns];
    return [city.id, parseMerchants(JSON.parse(readFileSync(file, "utf8")).elements, config)];
  })
);
const snapshotCount = cities.filter((c) => merchantsFor[c.id] !== standIns).length;

// Deal every year once.
const years = Array.from({ length: seedCount }, (_, i) => {
  const seed = `bal${i}`;
  return planYear(seed, home, cities).flatMap(({ month, cityId, role }) => {
    const city = cities.find((c) => c.id === cityId);
    const merchants = merchantsFor[city.id];
    return dealMonth({ seed, month, role, city, home, merchants, config, rate: RATES[city.currency] });
  });
});

// Random legal wallets (2-5 cards, fees within budget), no duplicates.
const rng = makeRng(2004);
const wallets = new Map();
for (let tries = 0; wallets.size < walletCount && tries < walletCount * 50; tries++) {
  const size = rng.pick(SIZES);
  const pick = rng.shuffle(cards).slice(0, size);
  if (pick.reduce((sum, c) => sum + c.annualFee, 0) > BUDGET) continue;
  // Keep deck order so ties break the same way every time.
  const ordered = cards.filter((c) => pick.includes(c));
  wallets.set(ordered.map((c) => c.id).join("+"), ordered);
}

const perCard = Object.fromEntries(
  cards.map((c) => [c.id, { held: 0, net: 0, ongoing: 0, KEEP: 0, DOWNGRADE: 0, CANCEL: 0 }])
);
const results = [];

for (const [key, wallet] of wallets) {
  let walletNet = 0;
  for (const purchases of years) {
    const { ledgers } = simulateYear(wallet, purchases, (_, quotes) => bestQuote(quotes).cardId);
    for (const card of wallet) {
      const ledger = ledgers[card.id];
      const value = cardValue(card, ledger);
      const verdict = verdictFor(value, baselineCents(ledger.spend), { used: ledger.purchaseCount > 0 });
      const s = perCard[card.id];
      s.held += 1;
      s.net += value.net;
      s.ongoing += value.net - value.welcome;
      s[verdict] += 1;
      walletNet += value.net;
    }
  }
  results.push({ key, wallet, net: walletNet / years.length });
}

results.sort((a, b) => b.net - a.net);
const top = results.slice(0, Math.max(10, Math.round(results.length * 0.05)));
const inTop = Object.fromEntries(cards.map((c) => [c.id, 0]));
for (const r of top) for (const c of r.wallet) inTop[c.id] += 1;

const usd = (cents) => `${cents < 0 ? "-" : ""}$${Math.abs(Math.round(cents / 100))}`;
const pct = (n, d) => `${Math.round((100 * n) / Math.max(d, 1))}%`.padStart(5);

console.log(`${wallets.size} wallets x ${years.length} years, ${snapshotCount}/${cities.length} cities from snapshots\n`);
console.log("card".padEnd(22), "fee".padStart(5), "avg net".padStart(8), "no-welcome".padStart(11), " KEEP  DOWN  CANC", " in top 5%");
for (const card of cards) {
  const s = perCard[card.id];
  console.log(
    card.id.padEnd(22),
    usd(card.annualFee).padStart(5),
    usd(s.net / s.held).padStart(8),
    usd(s.ongoing / s.held).padStart(11),
    pct(s.KEEP, s.held), pct(s.DOWNGRADE, s.held), pct(s.CANCEL, s.held),
    pct(inTop[card.id], top.length).padStart(9)
  );
}

const baseline = years.reduce((sum, y) => sum + baselineCents(y.reduce((t, p) => t + p.usdCents, 0)), 0) / years.length;
console.log(`\n1.5% baseline for a whole year: ${usd(baseline)}`);
console.log("\nBest wallets (avg net per year):");
for (const r of results.slice(0, 8)) console.log(`  ${usd(r.net).padStart(6)}  ${r.key}`);
console.log("Worst wallets:");
for (const r of results.slice(-3)) console.log(`  ${usd(r.net).padStart(6)}  ${r.key}`);

console.log("\nBest wallet with each fee card (rank of", results.length + "):");
for (const card of cards.filter((c) => c.annualFee > 0)) {
  const rank = results.findIndex((r) => r.wallet.includes(card));
  if (rank === -1) continue;
  console.log(`  #${String(rank + 1).padEnd(5)} ${usd(results[rank].net).padStart(6)}  ${results[rank].key}`);
}
