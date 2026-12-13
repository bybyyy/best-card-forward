// Renders scripts/og/og.html to public/og-image.jpg with headless Chrome,
// then converts it to JPEG with macOS's sips (a PNG would be ~0.5 MB).
// Needs the dev server running (npm run dev) and Google Chrome installed.
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const url = process.env.OG_URL ?? "http://localhost:5173/best-card-forward/scripts/og/og.html";
const out = fileURLToPath(new URL("../../public/og-image.jpg", import.meta.url));

// A throwaway profile, so this never touches your own Chrome profile.
const profile = mkdtempSync(join(tmpdir(), "og-chrome-"));
const png = join(profile, "og.png");
try {
execFileSync(CHROME, [
  "--headless=new",
  `--user-data-dir=${profile}`,
  "--no-first-run",
  "--no-default-browser-check",
  "--disable-extensions",
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--window-size=1200,630",
  "--virtual-time-budget=6000",
  `--screenshot=${png}`,
  url,
], { stdio: "inherit" });
execFileSync("sips", ["-s", "format", "jpeg", "-s", "formatOptions", "82", png, "--out", out], { stdio: "ignore" });
} finally {
  rmSync(profile, { recursive: true, force: true });
}
console.log(`Saved ${out}`);
