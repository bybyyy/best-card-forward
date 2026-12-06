// The payment terminal: a drop target for cards, an LCD that says what's
// due and what just happened, a Pay key for click-and-pay, and the receipt
// that curls out of it with this month's payments.
import { useDroppable } from "@dnd-kit/core";
import { formatUSD } from "../game/money.js";
import { receiptLines } from "./purchaseText.jsx";
import "./Terminal.css";

// justPaid: true only right after a payment in this visit, so a refresh
// doesn't replay the APPROVED light.
export default function Terminal({ purchase, selectedCard, onPay, lastPayment, lastCard, monthPayments, wallet, justPaid }) {
  const { isOver, setNodeRef, active } = useDroppable({ id: "terminal" });
  const holding = Boolean(active);

  let screenTop;
  let screenBottom;
  if (!purchase) {
    screenTop = "PLEASE WAIT";
    screenBottom = "dealing…";
  } else if (isOver) {
    screenTop = "RELEASE TO PAY";
    screenBottom = formatUSD(purchase.usdCents);
  } else {
    screenTop = `DUE ${formatUSD(purchase.usdCents)}`;
    screenBottom = holding ? "drop card here" : selectedCard ? `press PAY` : "tap a card";
  }

  const cardName = (id) => wallet.find((c) => c.id === id).name;

  return (
    <section className="terminal-area" aria-label="Payment terminal">
      <div ref={setNodeRef} className="terminal" data-over={isOver || undefined} data-holding={holding || undefined}>
        <div className="terminal-screen mono" aria-live="polite">
          {lastPayment && justPaid && !isOver && (
            <span className="approved" key={lastPayment.purchase.id}>
              APPROVED
            </span>
          )}
          <span className="screen-top">{screenTop}</span>
          <span className="screen-bottom">{screenBottom}</span>
        </div>
        <div className="terminal-keys" aria-hidden="true">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((k) => (
            <span key={k}>{k}</span>
          ))}
        </div>
        <button type="button" className="pay-key" disabled={!selectedCard || !purchase} onClick={onPay}>
          {selectedCard ? `Pay with ${selectedCard.name}` : "Pay"}
          <span className="pay-hint">Enter</span>
        </button>
        <span className="terminal-slot" aria-hidden="true" />
      </div>

      <div className="receipt-strip paper mono" aria-label="This month's receipt">
        {monthPayments.length === 0 ? (
          <p className="receipt-empty">— no payments yet this month —</p>
        ) : (
          <ol>
            {monthPayments.length > 3 && (
              <li className="r-earlier">· · · {monthPayments.length - 3} earlier · · ·</li>
            )}
            {monthPayments.slice(-3).map(({ purchase: p, cardId }) => (
              <li key={p.id}>
                <span className="r-merchant">{p.merchant}</span>
                <span className="r-amount">{formatUSD(p.usdCents)}</span>
                <span className="r-card">{cardName(cardId)}</span>
              </li>
            ))}
          </ol>
        )}
        {lastPayment && (
          <div className="receipt-last" key={lastPayment.purchase.id}>
            {receiptLines(lastCard, lastPayment.receipt).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
