import { useState } from "react";
import { local } from "../api/storage.js";
import { randomSeed } from "../game/deal.js";
import { PRESETS, totalFees } from "../game/draft.js";
import { formatUSD } from "../game/money.js";

const DEFAULT_HOME = "st-louis";

export default function Title({ dispatch, data, challengeSeed }) {
  const { cards, cities } = data;
  const [homeId, setHomeId] = useState(DEFAULT_HOME);
  const [here, setHere] = useState(null); // the player's location as a "city"
  const [locating, setLocating] = useState("idle"); // idle | asking | failed

  const best = local.get("bcf:best");
  const lastWallet = (local.get("bcf:lastWallet") ?? []).filter((id) => cards.some((c) => c.id === id));
  const presets = [
    ...PRESETS,
    ...(lastWallet.length >= 3
      ? [{ id: "last", name: "Your last wallet", blurb: "The cards you picked last time.", cardIds: lastWallet }]
      : []),
  ];

  const home = here ?? cities.find((c) => c.id === homeId);
  const game = () => ({
    seed: challengeSeed ?? randomSeed(),
    home,
    mode: here ? "neighborhood" : "standard",
    snapshotOnly: Boolean(challengeSeed),
  });

  function useMyLocation() {
    if (!navigator.geolocation) {
      setLocating("failed");
      return;
    }
    setLocating("asking");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setHere({
          id: "here",
          name: "Your neighborhood",
          country: "",
          lat: Number(pos.coords.latitude.toFixed(4)),
          lon: Number(pos.coords.longitude.toFixed(4)),
          currency: "USD",
          wiki: null,
        });
        setLocating("idle");
      },
      () => setLocating("failed"),
      { timeout: 10000, maximumAge: 10 * 60 * 1000 }
    );
  }

  function startPreset(preset) {
    const wallet = preset.cardIds.map((id) => cards.find((c) => c.id === id));
    dispatch({ type: "START", wallet, cities, game: game() });
  }

  return (
    <main className="screen">
      <p className="eyebrow">A credit card game</p>
      <h1>Best Card Forward</h1>
      <p className="lede">
        Draft a wallet. Spend a year at real businesses in real cities. Find out whether your cards
        earned their annual fees.
      </p>

      {challengeSeed && (
        <p className="notice">
          Challenge year <strong>{challengeSeed}</strong>: everyone with this link is dealt the same purchases.
        </p>
      )}
      {best && (
        <p className="muted">
          Your best year so far: {formatUSD(best.net)} net ({best.date}).
        </p>
      )}

      <section>
        <h2>Where you live</h2>
        {here ? (
          <p>
            Playing in your neighborhood ({here.lat}, {here.lon}).{" "}
            <button type="button" className="link" onClick={() => setHere(null)}>
              Pick a city instead
            </button>
          </p>
        ) : (
          <p>
            <label>
              Home city{" "}
              <select value={homeId} onChange={(e) => setHomeId(e.target.value)}>
                {cities
                  .filter((c) => c.currency === "USD")
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </label>{" "}
            or{" "}
            <button type="button" onClick={useMyLocation} disabled={locating === "asking"}>
              {locating === "asking" ? "Finding you…" : "Use my location"}
            </button>
          </p>
        )}
        {locating === "failed" && (
          <p className="muted">Your location isn't available, so pick a home city from the list.</p>
        )}
        <p className="muted">
          Eight months at home, four trips. Purchases come from real places near each city center,
          via OpenStreetMap.
        </p>
      </section>

      <section>
        <h2>Pick your cards</h2>
        <p>
          <button type="button" className="primary" onClick={() => dispatch({ type: "SETUP", game: game() })}>
            Draft a wallet
          </button>{" "}
          <span className="muted">Choose 3–5 of {cards.length} cards with up to $600 in annual fees.</span>
        </p>
        <p>Or play a ready-made wallet:</p>
        <ul className="presets">
          {presets.map((preset) => {
            const wallet = preset.cardIds.map((id) => cards.find((c) => c.id === id));
            return (
              <li key={preset.id}>
                <button type="button" onClick={() => startPreset(preset)}>
                  {preset.name}
                </button>{" "}
                {preset.blurb}{" "}
                <span className="muted">
                  ({wallet.map((c) => c.name).join(", ")}; {formatUSD(totalFees(wallet))} in fees)
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <footer className="muted small">
        Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>.
        Exchange rates: Frankfurter / ECB. City photos and text: Wikipedia. All cards and banks are
        made up.
      </footer>
    </main>
  );
}
