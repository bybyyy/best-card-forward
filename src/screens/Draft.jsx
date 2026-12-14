import { useState } from "react";
import CardTerms from "../components/CardTerms.jsx";
import CreditCard from "../components/CreditCard.jsx";
import { FEE_BUDGET, MAX_CARDS, MIN_CARDS, canStart, pickBlocker, totalFees } from "../game/draft.js";
import { formatUSD } from "../game/money.js";
import "./Draft.css";

const TYPE_LABELS = {
  flat: "Flat rate",
  student: "Starter",
  dining: "Dining",
  "premium-travel": "Premium travel",
  travel: "Travel",
  "no-foreign-fee": "No foreign fee",
  rotating: "Rotating 5%",
  "gas-transit": "Gas & transit",
  airline: "Airline",
  hotel: "Hotel",
  groceries: "Groceries",
  everyday: "Everyday",
};

export default function Draft({ state, dispatch, data }) {
  const { cards, cities, config } = data;
  const [flipped, setFlipped] = useState(() => new Set());
  const picked = state.picks.map((id) => cards.find((c) => c.id === id));
  const fees = totalFees(picked);
  const ready = canStart(picked);

  function toggleFlip(id) {
    setFlipped((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <main className="screen wide draft">
      <p>
        <button type="button" className="link" onClick={() => dispatch({ type: "QUIT" })}>
          ← Back
        </button>
      </p>
      <p className="eyebrow">Step 2 of 2</p>
      <h1 tabIndex={-1}>Draft your wallet</h1>
      <p className="lede">
        Pick {MIN_CARDS} to {MAX_CARDS} cards. Their annual fees together can't go over {formatUSD(FEE_BUDGET)}. Click a
        card (or focus it and press F) to flip it over.
      </p>
      <p className="small soft">
        Real US cards, with terms as of December 16, 2026, simplified to fit the game: no travel portals, merchant
        credits counted by category, welcome offers scaled down to the game's spending. Not affiliated with any issuer,
        and not financial advice.
      </p>

      <section className="wallet-bar paper" aria-label="Your wallet">
        <ol className="wallet-slots">
          {Array.from({ length: MAX_CARDS }, (_, i) => {
            const card = picked[i];
            return (
              <li key={card?.id ?? `empty-${i}`} className={card ? "filled" : "empty"}>
                {card ? (
                  <button
                    type="button"
                    className="slot-card"
                    onClick={() => dispatch({ type: "TOGGLE_PICK", cardId: card.id })}
                    aria-label={`Remove ${card.name}`}
                    title={`Remove ${card.name}`}
                  >
                    <CreditCard card={card} />
                  </button>
                ) : (
                  <span className="slot-empty">{i < MIN_CARDS ? i + 1 : "+"}</span>
                )}
              </li>
            );
          })}
        </ol>
        <div className="budget">
          <p className="budget-label mono" aria-live="polite">
            Fees {formatUSD(fees)} <span className="soft">/ {formatUSD(FEE_BUDGET)}</span>
          </p>
          <meter className="budget-meter" min="0" max={FEE_BUDGET} low={FEE_BUDGET * 0.75} high={FEE_BUDGET * 0.95} optimum={0} value={fees}>
            {formatUSD(fees)} of {formatUSD(FEE_BUDGET)}
          </meter>
        </div>
        <button
          type="button"
          className="primary"
          disabled={!ready}
          onClick={() => dispatch({ type: "START", wallet: picked, cities })}
        >
          {ready ? "Start the year" : `Pick ${Math.max(0, MIN_CARDS - picked.length)} more`}
        </button>
      </section>

      <ul className="deck">
        {cards.map((card) => {
          const isPicked = state.picks.includes(card.id);
          const blocker = isPicked ? null : pickBlocker(picked, card);
          const isFlipped = flipped.has(card.id);
          return (
            <li key={card.id} className="deck-item" data-picked={isPicked || undefined} data-blocked={blocker ? true : undefined}>
              <button
                type="button"
                className="flip-target"
                onClick={() => toggleFlip(card.id)}
                onKeyDown={(e) => {
                  if (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey && !e.altKey) {
                    e.preventDefault();
                    toggleFlip(card.id);
                  }
                }}
                aria-keyshortcuts="F"
                aria-label={`${isFlipped ? "Show the front of" : "Flip"} ${card.name}`}
              >
                <CreditCard card={card} config={config} flipped={isFlipped} interactive />
              </button>
              <div className="deck-text">
                <p className="eyebrow">{TYPE_LABELS[card.type] ?? card.type}</p>
                <h2>{card.name}</h2>
                <p className="deck-fee mono">{card.annualFee ? `${formatUSD(card.annualFee)} / year` : "No annual fee"}</p>
                <p className="deck-blurb">{card.blurb}</p>
                <details>
                  <summary>All terms</summary>
                  <CardTerms card={card} config={config} />
                </details>
                <div className="deck-actions">
                  <button
                    type="button"
                    className={isPicked ? undefined : "primary"}
                    aria-pressed={isPicked}
                    disabled={Boolean(blocker)}
                    onClick={() => dispatch({ type: "TOGGLE_PICK", cardId: card.id })}
                  >
                    {isPicked ? "In your wallet ✓" : "Add to wallet"}
                  </button>
                  {blocker && <span className="small soft">{blocker}</span>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
