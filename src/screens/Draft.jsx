import { useState } from "react";
import CreditCard from "../components/CreditCard.jsx";
import TermsDialog from "../components/TermsDialog.jsx";
import { FEE_BUDGET, MAX_CARDS, MIN_CARDS, canStart, pickBlocker, totalFees } from "../game/draft.js";
import { formatUSD } from "../game/money.js";
import "./Draft.css";

const TYPE_LABELS = {
  flat: "Flat rate",
  everyday: "Everyday",
  dining: "Dining",
  travel: "Travel",
  "premium-travel": "Premium travel",
  cobrand: "Airline & hotel",
};

// Ways to order the deck. Ties keep the deck's own order.
const SORTS = {
  deck: { label: "Deck order", compare: () => 0 },
  "fee-desc": { label: "Annual fee: highest first", compare: (a, b) => b.annualFee - a.annualFee },
  "fee-asc": { label: "Annual fee: lowest first", compare: (a, b) => a.annualFee - b.annualFee },
  name: { label: "Name: A to Z", compare: (a, b) => a.name.localeCompare(b.name) },
};

export default function Draft({ state, dispatch, data }) {
  const { cards, cities, config } = data;
  // Click a card to flip it to its back (its main rates and fee); "All
  // terms" opens the full terms in a pop-up.
  const [termsCard, setTermsCard] = useState(null);
  const [flipped, setFlipped] = useState(() => new Set());

  function toggleFlip(id) {
    setFlipped((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  const [kind, setKind] = useState("all"); // a card type, or "all"
  const [sort, setSort] = useState("deck");
  // Kinds in the order of TYPE_LABELS, then any the labels don't know.
  const kinds = [...new Set([...Object.keys(TYPE_LABELS), ...cards.map((c) => c.type)])].filter((k) => cards.some((c) => c.type === k));
  const shown = cards.filter((c) => kind === "all" || c.type === kind).sort(SORTS[sort].compare);
  const picked = state.picks.map((id) => cards.find((c) => c.id === id));
  const fees = totalFees(picked);
  const ready = canStart(picked);


  return (
    <main className="screen wide draft">
      <p>
        <button type="button" className="link" onClick={() => dispatch({ type: "QUIT" })}>
          ← Back
        </button>
      </p>
      <p className="eyebrow">Step 2 of 2 · {state.length === "year" ? "a full year" : "quick game, one month"}</p>
      <h1 tabIndex={-1}>Draft your wallet</h1>
      <p className="lede">
        Pick {MIN_CARDS} to {MAX_CARDS} cards. Their annual fees together can't go over {formatUSD(FEE_BUDGET)}. Click a
        card to flip it and see its rates; <strong>All terms</strong> has the full details.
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
          {ready ? (state.length === "year" ? "Start the year" : "Start the month") : `Pick ${Math.max(0, MIN_CARDS - picked.length)} more`}
        </button>
      </section>

      <section className="deck-tools" aria-label="Filter and sort the cards">
        <div className="kind-chips" role="group" aria-label="Show">
          {["all", ...kinds].map((k) => {
            const count = k === "all" ? cards.length : cards.filter((c) => c.type === k).length;
            return (
              <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>
                {k === "all" ? "All cards" : (TYPE_LABELS[k] ?? k)} <span className="chip-count">{count}</span>
              </button>
            );
          })}
        </div>
        <div className="deck-sort">
          <label>
            <span className="eyebrow">Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              {Object.entries(SORTS).map(([value, s]) => (
                <option key={value} value={value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <p className="deck-count small" aria-live="polite">
            Showing {shown.length} of {cards.length}
          </p>
        </div>
      </section>

      <ul className="deck">
        {shown.map((card) => {
          const isPicked = state.picks.includes(card.id);
          const blocker = isPicked ? null : pickBlocker(picked, card);
          return (
            <li key={card.id} className="deck-item" data-picked={isPicked || undefined} data-blocked={blocker ? true : undefined}>
              <button
                type="button"
                className="card-target"
                aria-pressed={flipped.has(card.id)}
                aria-label={`${flipped.has(card.id) ? "Show the front of" : "Flip"} ${card.name}`}
                onClick={() => toggleFlip(card.id)}
              >
                <CreditCard card={card} config={config} flipped={flipped.has(card.id)} interactive />
              </button>
              <div className="deck-text">
                <p className="eyebrow">{TYPE_LABELS[card.type] ?? card.type}</p>
                <h2>{card.name}</h2>
                <p className="deck-fee mono">{card.annualFee ? `${formatUSD(card.annualFee)} / year` : "No annual fee"}</p>
                <p className="deck-blurb">{card.blurb}</p>
                <button
                  type="button"
                  className="link terms-open"
                  aria-haspopup="dialog"
                  aria-label={`All terms for ${card.name}`}
                  onClick={() => setTermsCard(card)}
                >
                  All terms
                </button>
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

      <TermsDialog card={termsCard} config={config} onClose={() => setTermsCard(null)} />
    </main>
  );
}
