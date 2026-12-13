// fetch + JSON with a timeout and readable errors. Works in the browser and
// in Node (18+), so the snapshot script and the game share it.

export class FetchError extends Error {
  constructor(message, { status = null, url = null } = {}) {
    super(message);
    this.name = "FetchError";
    this.status = status; // HTTP status, or null for timeouts / network errors
    this.url = url;
  }
}

// timeoutMs: give up after this long. signal: an extra AbortSignal (e.g. the
// player left the screen). Everything else is passed to fetch().
export async function fetchJSON(url, { timeoutMs = 8000, signal, ...init } = {}) {
  // Development only (removed from the production build): pretend some APIs
  // are down. In the console: sessionStorage.setItem("bcf:fail", "overpass,frankfurter,wikipedia")
  if (import.meta.env?.DEV && typeof sessionStorage !== "undefined") {
    const down = (sessionStorage.getItem("bcf:fail") ?? "").split(",").filter(Boolean);
    if (down.some((host) => String(url).includes(host))) {
      throw new FetchError("network error (simulated outage)", { url });
    }
  }

  const timeout = AbortSignal.timeout(timeoutMs);
  const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;

  let response;
  try {
    response = await fetch(url, { ...init, signal: combined });
  } catch (err) {
    if (timeout.aborted) throw new FetchError(`timed out after ${timeoutMs / 1000}s`, { url });
    if (signal?.aborted) throw err; // the caller cancelled: pass it through
    throw new FetchError(`network error (${err.message})`, { url });
  }

  if (!response.ok) {
    throw new FetchError(`HTTP ${response.status} ${response.statusText}`.trim(), {
      status: response.status,
      url,
    });
  }

  try {
    return await response.json();
  } catch {
    throw new FetchError("response was not valid JSON", { status: response.status, url });
  }
}
