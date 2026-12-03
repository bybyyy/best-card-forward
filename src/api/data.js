// The game's own data files in public/data. Paths respect Vite's base
// ("/best-card-forward/" on GitHub Pages).
import { fetchJSON } from "./fetchJSON.js";

const BASE = import.meta.env?.BASE_URL ?? "/";

export function dataUrl(path) {
  return `${BASE}data/${path}`;
}

export async function loadGameData() {
  const [cards, cities, config, ratesFallback] = await Promise.all(
    ["cards.json", "cities.json", "categories.json", "rates-fallback.json"].map((file) =>
      fetchJSON(dataUrl(file), { timeoutMs: 15000 })
    )
  );
  return { cards, cities, config, ratesFallback };
}
