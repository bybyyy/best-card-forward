// USD exchange rates from Frankfurter (European Central Bank reference
// rates), fetched once per game. Never fails: falls back to the bundled
// rates in public/data/rates-fallback.json and says how old they are.
import { fetchJSON } from "./fetchJSON.js";

const ENDPOINT = "https://api.frankfurter.dev/v1/latest";

let pending = null;

// Returns { rates: { JPY: 162.01, ... , USD: 1 }, date: "2026-12-16", live }.
export function getRates(currencies, fallback) {
  pending ??= load(currencies, fallback);
  return pending;
}

async function load(currencies, fallback) {
  const wanted = [...new Set(currencies)].filter((c) => c !== "USD");
  const offline = { rates: { ...fallback.rates, USD: 1 }, date: fallback.date, live: false };
  try {
    const url = `${ENDPOINT}?base=USD&symbols=${wanted.join(",")}`;
    const json = await fetchJSON(url, { timeoutMs: 6000 });
    const rates = { ...offline.rates, ...json.rates, USD: 1 };
    const complete = wanted.every((c) => Number.isFinite(rates[c]) && rates[c] > 0);
    return complete ? { rates, date: json.date, live: true } : offline;
  } catch {
    return offline;
  }
}
