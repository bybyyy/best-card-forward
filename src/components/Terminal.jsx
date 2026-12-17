// The payment terminal: a drop target for cards, an LCD that says what's
// due and what just happened, a Pay key for click-and-pay, and the receipt
// that curls out of it with this month's payments.
import { useLayoutEffect, useRef, useState } from "react";
import { useDroppable } from "@dnd-kit/core";
import { formatUSD } from "../game/money.js";
import CategoryIcon from "./CategoryIcon.jsx";
import { receiptLines } from "./purchaseText.jsx";
import "./Terminal.css";

// The receipt shows as many of this month's payments as fit between its top
// and the bottom of the window (at least three), oldest folded into "N
// earlier". On phones, where the hand sits below it, it keeps to three.
const MIN_LINES = 3;

function useReceiptFit(stripRef, deps) {
  const [fit, setFit] = useState(MIN_LINES);
  useLayoutEffect(() => {
    function measure() {
      const strip = stripRef.current;
      const item = strip?.querySelector("li:not(.r-earlier)");
      if (!item || !window.matchMedia("(width >= 48rem)").matches) {
        setFit(MIN_LINES);
        return;
      }
      const list = item.parentElement;
      const gap = parseFloat(getComputedStyle(list).rowGap) || 0;
      const items = [...list.querySelectorAll("li:not(.r-earlier)")];
      // Layout sizes (offsetHeight), not on-screen boxes: the strip is drawn
      // a little crooked, which would inflate getBoundingClientRect.
      // The average payment's height, gap included (a long name can wrap).
      const itemHeight = items.reduce((sum, li) => sum + li.offsetHeight, 0) / items.length + gap;
      const stripTop = strip.getBoundingClientRect().top + window.scrollY;
      // Everything on the strip that isn't the list: padding, the last
      // payment's details. The list is what grows.
      const fixed = strip.offsetHeight - list.offsetHeight;
      // Room down to the window's bottom edge, less a small margin and the
      // "N earlier" line, which is shorter than a payment.
      const earlierLine = (strip.querySelector(".r-earlier")?.offsetHeight ?? itemHeight / 3) + gap;
      const room = window.innerHeight - stripTop - fixed - 16 - earlierLine + gap;
      setFit(Math.max(MIN_LINES, Math.floor(room / itemHeight)));
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return fit;
}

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
  const stripRef = useRef(null);
  const fit = useReceiptFit(stripRef, [monthPayments.length, lastPayment]);
  const shown = monthPayments.slice(-fit);
  const earlier = monthPayments.length - shown.length;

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

      <div ref={stripRef} className="receipt-strip paper mono" aria-label="This month's receipt">
        {monthPayments.length === 0 ? (
          <p className="receipt-empty">— no payments yet this month —</p>
        ) : (
          <ol>
            {earlier > 0 && <li className="r-earlier">· · · {earlier} earlier · · ·</li>}
            {shown.map(({ purchase: p, cardId }) => (
              <li key={p.id}>
                <span className="r-merchant">
                  <CategoryIcon category={p.category} className="r-icon" />
                  {p.merchant}
                </span>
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
