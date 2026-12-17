import { useState } from "react";
import { local } from "../api/storage.js";
import CreditCard from "../components/CreditCard.jsx";
import { randomSeed } from "../game/deal.js";
import { MAX_CARDS, MIN_CARDS, PRESETS, totalFees } from "../game/draft.js";
import { formatUSD } from "../game/money.js";
import "./Title.css";

const DEFAULT_HOME = "st-louis";
const HERO_CARDS = ["amex-gold", "chase-freedom-flex", "chase-sapphire-reserve"];

export default function Title({ dispatch, data, challengeSeed, challengeLength }) {
  const { cards, cities } = data;
  const [homeId, setHomeId] = useState(DEFAULT_HOME);
  const [length, setLength] = useState(challengeLength ?? "month"); // "month" (quick) | "year"
  const [here, setHere] = useState(null); // the player's location as a "city"
  const [locating, setLocating] = useState("idle"); // idle | asking | failed

  const best = local.get(length === "year" ? "bcf:best:v2" : "bcf:best:month");
  const lastWallet = (local.get("bcf:lastWallet") ?? []).filter((id) => cards.some((c) => c.id === id));
  const presets = [
    ...PRESETS,
    ...(lastWallet.length >= 3
      ? [{ id: "last", name: "Your last wallet", blurb: "The cards you picked last time.", cardIds: lastWallet }]
      : []),
  ];
  const byId = (id) => cards.find((c) => c.id === id);

  const home = here ?? cities.find((c) => c.id === homeId);
  const game = () => ({
    seed: challengeSeed ?? randomSeed(),
    home,
    mode: here ? "neighborhood" : "standard",
    length,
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
    dispatch({ type: "START", wallet: preset.cardIds.map(byId), cities, game: game() });
  }

  return (
    <main className="screen wide title-screen">
      <header className="title-hero">
        <div>
          <p className="eyebrow">A credit card game</p>
          <h1 tabIndex={-1}>Best Card Forward</h1>
          <p className="lede">
            A game for finding the credit cards that suit the way you spend. Pick a wallet of real cards,
            pay for real purchases at real places, and see which cards actually pay you back.
          </p>
          <ol className="how-it-works">
            <li>
              <span>
                <strong>Pick {MIN_CARDS}–{MAX_CARDS} cards</strong>: ones you carry, or ones you're thinking about.
              </span>
            </li>
            <li>
              <span>
                <strong>Pay for each purchase</strong> with the card you think earns the most on it.
              </span>
            </li>
            <li>
              <span>
                <strong>Read your statement</strong>: what each card earned against its fee, and whether to keep
                it.
              </span>
            </li>
          </ol>
          {challengeSeed && (
            <p className="title-note paper">
              Challenge <strong className="mono">{challengeSeed}</strong>: everyone with this link is dealt the
              same purchases.
            </p>
          )}
          {best && (
            <p className="muted small">
              Your best {length === "year" ? "year" : "month"}: <strong className="mono">{formatUSD(best.net)}</strong>{" "}
              net, {best.date}.
            </p>
          )}
        </div>
        <div className="title-fan">
          {HERO_CARDS.map((id, i) => (
            <CreditCard key={id} card={byId(id)} interactive style={{ "--i": i }} />
          ))}
        </div>
      </header>

      <div className="title-grid">
        <section className="title-panel paper">
          <h2>1. Where and how long</h2>
          {here ? (
            <p>
              Playing in your neighborhood <span className="mono small">({here.lat}, {here.lon})</span>.{" "}
              <button type="button" className="link" onClick={() => setHere(null)}>
                Pick a city instead
              </button>
            </p>
          ) : (
            <div className="title-home">
              <label>
                <span className="eyebrow">Home city</span>
                <select value={homeId} onChange={(e) => setHomeId(e.target.value)}>
                  {cities
                    .filter((c) => c.currency === "USD")
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
              <span className="muted">or</span>
              <button type="button" onClick={useMyLocation} disabled={locating === "asking"}>
                {locating === "asking" ? "Finding you…" : "Use my location"}
              </button>
            </div>
          )}
          {locating === "failed" && (
            <p className="small">Your location isn't available, so pick a home city from the list.</p>
          )}
          <fieldset className="title-length">
            <legend className="eyebrow">How long</legend>
            <label className="choice">
              <input type="radio" name="length" value="month" checked={length === "month"} onChange={() => setLength("month")} />
              <span>
                <strong>Quick: one month</strong> <span className="soft">· 12 purchases, about 5 minutes</span>
              </span>
            </label>
            <label className="choice">
              <input type="radio" name="length" value="year" checked={length === "year"} onChange={() => setLength("year")} />
              <span>
                <strong>A full year</strong> <span className="soft">· 72 purchases, with four trips</span>
              </span>
            </label>
          </fieldset>
          <p className="small soft">
            {length === "year"
              ? "Eight months at home, four trips abroad or across the country, with welcome bonuses and credits that run all year."
              : "A month at home with one flight. Each card's fee and credits count as one month's share of its year."}{" "}
            Every purchase is at a real place near the city center, from OpenStreetMap.
          </p>
        </section>

        <section className="title-panel paper">
          <h2>2. Pick your cards</h2>
          <p>
            <button type="button" className="primary big" onClick={() => dispatch({ type: "SETUP", game: game() })}>
              Draft a wallet
            </button>
          </p>
          <p className="small soft">
            Choose {MIN_CARDS}–{MAX_CARDS} of {cards.length} real US cards, with no more than $1,000 in annual fees between them.
          </p>
        </section>
      </div>

      <section>
        <h2>Or deal me a ready-made wallet</h2>
        <ul className="presets">
          {presets.map((preset) => {
            const wallet = preset.cardIds.map(byId);
            return (
              <li key={preset.id}>
                <button type="button" className="preset" onClick={() => startPreset(preset)}>
                  <span className="preset-fan" aria-hidden="true">
                    {wallet.map((card, i) => (
                      <CreditCard key={card.id} card={card} style={{ "--i": i, "--n": wallet.length }} />
                    ))}
                  </span>
                  <span className="preset-name">{preset.name}</span>
                  <span className="preset-blurb">{preset.blurb}</span>
                  <span className="preset-meta mono">
                    {wallet.length} cards · {formatUSD(totalFees(wallet))} in fees
                  </span>
                  <span className="visually-hidden">: {wallet.map((c) => c.name).join(", ")}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <footer className="title-footer small muted">
        Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a> (ODbL).
        Exchange rates: Frankfurter, from European Central Bank data. City photos and text: Wikipedia.
        Card names belong to their issuers; this game isn't affiliated with any of them. Terms as of December 16, 2026,
        simplified. Not financial advice.
      </footer>
    </main>
  );
}
