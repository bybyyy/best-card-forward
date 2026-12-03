import CardTerms from "../components/CardTerms.jsx";
import { FEE_BUDGET, MAX_CARDS, MIN_CARDS, canStart, pickBlocker, totalFees } from "../game/draft.js";
import { formatUSD } from "../game/money.js";

export default function Draft({ state, dispatch, data }) {
  const { cards, cities, config } = data;
  const picked = state.picks.map((id) => cards.find((c) => c.id === id));
  const fees = totalFees(picked);
  const ready = canStart(picked);

  return (
    <main className="screen wide">
      <p>
        <button type="button" className="link" onClick={() => dispatch({ type: "QUIT" })}>
          ← Back
        </button>
      </p>
      <h1>Draft your wallet</h1>
      <p className="lede">
        Pick {MIN_CARDS}–{MAX_CARDS} cards. Their annual fees together can't go over {formatUSD(FEE_BUDGET)}.
      </p>

      <section className="wallet-bar" aria-live="polite">
        <p>
          <strong>Your wallet:</strong>{" "}
          {picked.length === 0 ? "empty" : picked.map((c) => c.name).join(", ")}
        </p>
        <p>
          <label>
            Fees {formatUSD(fees)} of {formatUSD(FEE_BUDGET)}{" "}
            <meter min="0" max={FEE_BUDGET} value={fees} />
          </label>
        </p>
        <button
          type="button"
          className="primary"
          disabled={!ready}
          onClick={() => dispatch({ type: "START", wallet: picked, cities })}
        >
          {ready ? "Start the year" : `Pick ${Math.max(0, MIN_CARDS - picked.length)} more`}
        </button>
      </section>

      <ul className="card-list">
        {cards.map((card) => {
          const isPicked = state.picks.includes(card.id);
          const blocker = isPicked ? null : pickBlocker(picked, card);
          return (
            <li key={card.id} className={isPicked ? "picked" : undefined}>
              <article>
                <h2>{card.name}</h2>
                <p className="muted">
                  {card.issuer} · {card.annualFee ? `${formatUSD(card.annualFee)} a year` : "no fee"}
                </p>
                <p>
                  <em>{card.blurb}</em>
                </p>
                <CardTerms card={card} config={config} />
                <button
                  type="button"
                  aria-pressed={isPicked}
                  disabled={Boolean(blocker)}
                  title={blocker ?? undefined}
                  onClick={() => dispatch({ type: "TOGGLE_PICK", cardId: card.id })}
                >
                  {isPicked ? "Remove" : "Add to wallet"}
                </button>
                {blocker && <span className="muted small"> {blocker}</span>}
              </article>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
