// Your hand: the wallet's cards fanned along the bottom of the counter.
// Each card can be dragged onto the terminal, or tapped to pick it and then
// paid with the Pay key. Under each card: its credit stubs and the welcome
// bonus quest meter.
import { useState } from "react";
import { useDraggable } from "@dnd-kit/core";
import { purchaseRate } from "../game/describe.js";
import { formatUSD } from "../game/money.js";
import { quote, welcomeProgress } from "../game/rules.js";
import { useSettings } from "../settings.jsx";
import CreditCard from "./CreditCard.jsx";
import "./Hand.css";

function CreditStubs({ card, ledger }) {
  const stubs = (card.credits ?? []).map((credit, i) => ({ credit, left: ledger.credits[i] }));
  if (stubs.length === 0) return null;
  return (
    <ul className="stubs" aria-label="Credits">
      {stubs.map(({ credit, left }) => (
        <li key={credit.label} className="stub" data-used={left === 0 || undefined}>
          <span className="stub-amount mono">{formatUSD(left)}</span>
          <span className="stub-label">
            {credit.label.replace(/^\$[\d,.]+ (monthly |quarterly |semiannual |annual )?/, "").replace(/ credit$/, "")}
            <span className="stub-period mono"> · {credit.period}</span>
          </span>
          {left === 0 && <span className="visually-hidden"> (used)</span>}
        </li>
      ))}
    </ul>
  );
}

export function QuestMeter({ card, ledger, month }) {
  const p = welcomeProgress(card, ledger, month);
  if (!p || p.missed) return null;
  if (p.earned) {
    return <p className="quest earned">Welcome bonus earned</p>;
  }
  const pct = Math.min(100, (p.spend / p.target) * 100);
  return (
    <div className="quest">
      <p className="quest-label mono">
        Bonus {formatUSD(p.spend)} / {formatUSD(p.target)}
        <span>
          {p.monthsLeft} mo left
        </span>
      </p>
      <div
        className="quest-bar"
        role="progressbar"
        aria-label={`Welcome bonus: ${formatUSD(p.spend)} of ${formatUSD(p.target)}, ${p.monthsLeft} months left`}
        aria-valuemin={0}
        aria-valuemax={p.target}
        aria-valuenow={p.spend}
      >
        <span style={{ inlineSize: `${pct}%` }} />
      </div>
    </div>
  );
}

// What this card earns on the purchase at the register: "3x on dining ·
// 4.5% back", so the multiplier and what it's worth are both in view.
// Expert mode leaves the % back off: the player works out what a point is worth.
function RateLine({ card, ledger, purchase, config, expert }) {
  if (!purchase) return null;
  const r = purchaseRate(card, quote(card, ledger, purchase), purchase, config);
  return (
    <span className="hand-rate">
      <span className="hand-rate-main">{r.rate}</span>
      {r.back && !expert && <span className="hand-rate-back mono"> = {r.back}</span>}
      {r.extras.map((x) => (
        <span key={x} className="hand-rate-extra">
          {" "}
          · {x}
        </span>
      ))}
    </span>
  );
}

function HandCard({ card, ledger, month, config, purchase, number, count, selected, onSelect, expert }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: card.id });
  const [flipped, setFlipped] = useState(false);
  return (
    <li className="hand-card" style={{ "--i": number - 1, "--n": count }} data-selected={selected || undefined} data-dragging={isDragging || undefined}>
      <button
        ref={setNodeRef}
        type="button"
        className="hand-pick"
        data-card-id={card.id}
        aria-pressed={selected}
        aria-describedby={attributes["aria-describedby"]}
        onClick={onSelect}
        {...listeners}
        onKeyDown={(e) => {
          if (e.key.toLowerCase() === "f" && !e.metaKey && !e.ctrlKey && !e.altKey) {
            e.preventDefault();
            setFlipped((f) => !f);
          }
        }}
        aria-keyshortcuts="F"
      >
        <CreditCard card={card} config={config} interactive flipped={flipped} />
        <span className="hand-name">
          <kbd>{number}</kbd> {card.name}
        </span>
        <RateLine card={card} ledger={ledger} purchase={purchase} config={config} expert={expert} />
      </button>
      <button
        type="button"
        className="link hand-flip"
        aria-pressed={flipped}
        aria-label={`${flipped ? "Show the front of" : "Flip"} ${card.name}`}
        onClick={() => setFlipped((f) => !f)}
      >
        {flipped ? "Flip back" : "Flip for rates"}
      </button>
      <CreditStubs card={card} ledger={ledger} />
      <QuestMeter card={card} ledger={ledger} month={month} />
    </li>
  );
}

export default function Hand({ wallet, ledgers, month, config, purchase, selectedId, onSelect }) {
  const { expert } = useSettings();
  return (
    <section className="hand-area" aria-label="Your hand">
      {purchase && (
        <p className="hand-ask">
          {selectedId
            ? `Paying with ${wallet.find((c) => c.id === selectedId)?.name}? Press Pay, or Enter.`
            : "Which card are you paying with?"}
        </p>
      )}
      <ol className="hand">
        {wallet.map((card, i) => (
          <HandCard
            key={card.id}
            card={card}
            ledger={ledgers[card.id]}
            month={month}
            config={config}
            purchase={purchase}
            number={i + 1}
            count={wallet.length}
            selected={selectedId === card.id}
            onSelect={() => onSelect(card.id)}
            expert={expert}
          />
        ))}
      </ol>
      {expert ? (
        <p className="hand-help small">
          <strong>Expert mode:</strong> the % back is hidden. 3x means 3 points for every dollar, and a point is
          worth a different amount on each card, so work out what each one really returns. (Turn it off in Settings.)
        </p>
      ) : (
        <p className="hand-help small">
          <strong>Reading the rates:</strong> 3x means 3 points for every dollar. A point is worth a different amount
          on each card, so compare the <strong>% back</strong>: that's what the purchase actually returns.
        </p>
      )}
      <p className="hand-help small">
        Drag a card onto the terminal, or tap one and press Pay; click anywhere else to put it back. Keys:
        1–{wallet.length} pick, Enter pays, Esc puts it back, F flips the focused card.
      </p>
    </section>
  );
}
