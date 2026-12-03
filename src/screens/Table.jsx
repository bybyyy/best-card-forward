// The counter: this month's purchase, your hand, and the terminal's last
// answer. Pick a card (click, or keys 1-5) and Pay (button or Enter).
import { useEffect, useState } from "react";
import CardTerms from "../components/CardTerms.jsx";
import Postcard from "../components/Postcard.jsx";
import { formatLocal, formatUSD } from "../game/money.js";
import { cardValue, welcomeProgress } from "../game/rules.js";

export function PurchaseAmount({ purchase }) {
  if (purchase.currency === "USD") return formatUSD(purchase.usdCents);
  return (
    <>
      {formatLocal(purchase.local, purchase.currency)} <span className="muted">({formatUSD(purchase.usdCents)})</span>
    </>
  );
}

export function merchantName(purchase) {
  return purchase.nameEn ? `${purchase.merchant} (${purchase.nameEn})` : purchase.merchant;
}

function receiptLines(card, receipt) {
  const lines = [];
  lines.push(
    card.currency === "cash back"
      ? `+${formatUSD(receipt.pointsValue)} cash back`
      : `+${receipt.points.toLocaleString("en-US")} points (${formatUSD(receipt.pointsValue)})`
  );
  for (const c of receipt.credits) lines.push(`${c.label}: ${formatUSD(c.cents)} back`);
  if (receipt.fxFee) lines.push(`Foreign transaction fee: −${formatUSD(receipt.fxFee)}`);
  if (receipt.welcomePoints) lines.push(`Welcome bonus unlocked: +${formatUSD(receipt.welcomeValue)}!`);
  return lines;
}

function HandCard({ card, ledger, month, config, number, selected, onSelect }) {
  const progress = welcomeProgress(card, ledger, month);
  const creditsLeft = (card.credits ?? [])
    .map((credit, i) => ({ credit, left: ledger.credits[i] }))
    .filter(({ left }) => left > 0);
  return (
    <li className={selected ? "selected" : undefined}>
      <button type="button" aria-pressed={selected} onClick={onSelect}>
        <kbd>{number}</kbd> {card.name}
      </button>
      {creditsLeft.length > 0 && (
        <ul className="small credits">
          {creditsLeft.map(({ credit, left }) => (
            <li key={credit.label}>
              {credit.label}
              {left < credit.amount && `: ${formatUSD(left)} left`}
            </li>
          ))}
        </ul>
      )}
      {progress && !progress.earned && !progress.missed && (
        <p className="small">
          Welcome bonus: {formatUSD(progress.spend)} of {formatUSD(progress.target)},{" "}
          {progress.monthsLeft} {progress.monthsLeft === 1 ? "month" : "months"} left{" "}
          <meter min="0" max={progress.target} value={progress.spend} />
        </p>
      )}
      {progress?.earned && <p className="small">Welcome bonus earned.</p>}
      <details>
        <summary className="small">Terms</summary>
        <CardTerms card={card} config={config} />
      </details>
    </li>
  );
}

export default function Table({ state, dispatch, data }) {
  const { config } = data;
  const { wallet, ledgers, deal, index, month, lastPayment } = state;
  const entry = state.itinerary[month];
  const purchase = deal?.purchases[index];
  const [selectedId, setSelectedId] = useState(null);

  // A fresh choice for every purchase.
  useEffect(() => setSelectedId(null), [purchase?.id]);

  function pay(cardId = selectedId) {
    if (cardId && purchase) dispatch({ type: "PAY", cardId });
  }

  useEffect(() => {
    function onKey(e) {
      if (e.target.closest?.("input, select, textarea") || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= wallet.length) {
        setSelectedId(wallet[n - 1].id);
        e.preventDefault();
      } else if (e.key === "Enter" && selectedId && e.target.tagName !== "BUTTON") {
        pay();
        e.preventDefault();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const totals = wallet
    .map((c) => cardValue(c, ledgers[c.id]))
    .reduce(
      (t, v) => ({
        earned: t.earned + v.rewards + v.welcome + v.creditsUsed,
        costs: t.costs + v.annualFee + v.fxFees,
        net: t.net + v.net,
      }),
      { earned: 0, costs: 0, net: 0 }
    );
  const lastCard = lastPayment && wallet.find((c) => c.id === lastPayment.cardId);

  return (
    <main className="screen wide table">
      <header className="table-head">
        <Postcard entry={entry} rate={deal?.rate} ratesDate={deal?.ratesDate} ratesLive={deal?.ratesLive} source={deal?.source} compact />
        <p className="muted">
          Year so far: {formatUSD(totals.earned)} earned, {formatUSD(totals.costs)} in fees ·{" "}
          <strong>net {formatUSD(totals.net)}</strong>
        </p>
      </header>

      <section className="ticket" aria-live="polite">
        {!purchase ? (
          <p>Dealing this month's purchases…</p>
        ) : (
          <>
            <p className="eyebrow">
              Purchase {index + 1} of {deal.purchases.length} · {config.categories[purchase.category].label}
            </p>
            <h2>{merchantName(purchase)}</h2>
            <p className="amount">
              <PurchaseAmount purchase={purchase} />
            </p>
          </>
        )}
      </section>

      <section className="terminal" aria-live="polite">
        <button type="button" className="primary" disabled={!selectedId || !purchase} onClick={() => pay()}>
          {selectedId ? `Pay with ${wallet.find((c) => c.id === selectedId).name}` : "Pick a card to pay"}
        </button>
        {lastPayment && (
          <div className="readout">
            <p className="small muted">
              Last: {merchantName(lastPayment.purchase)}, {formatUSD(lastPayment.purchase.usdCents)} on {lastCard.name}
            </p>
            <ul>
              {receiptLines(lastCard, lastPayment.receipt).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section>
        <h2 className="visually-hidden">Your hand</h2>
        <ol className="hand">
          {wallet.map((card, i) => (
            <HandCard
              key={card.id}
              card={card}
              ledger={ledgers[card.id]}
              month={month}
              config={config}
              number={i + 1}
              selected={selectedId === card.id}
              onSelect={() => setSelectedId(card.id)}
            />
          ))}
        </ol>
        <p className="small muted">Keys: 1–{wallet.length} pick a card, Enter pays.</p>
      </section>

      <p>
        <button
          type="button"
          className="link"
          onClick={() => {
            if (window.confirm("Quit this game? Your year so far will be lost.")) dispatch({ type: "QUIT" });
          }}
        >
          Quit to title
        </button>
      </p>
    </main>
  );
}
