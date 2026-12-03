// City photo and intro for the postcard, from the Wikipedia REST API.
// Resolves to null on any failure; the postcard then shows type only.
import { fetchJSON } from "./fetchJSON.js";

const cache = new Map();

export function getCitySummary(wikiTitle) {
  if (!wikiTitle) return Promise.resolve(null);
  if (!cache.has(wikiTitle)) cache.set(wikiTitle, load(wikiTitle));
  return cache.get(wikiTitle);
}

async function load(title) {
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`;
    const json = await fetchJSON(url, { timeoutMs: 6000 });
    return {
      title: json.title,
      extract: json.extract ?? "",
      image: json.thumbnail?.source ?? null,
      url: json.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${title}`,
    };
  } catch {
    return null;
  }
}
