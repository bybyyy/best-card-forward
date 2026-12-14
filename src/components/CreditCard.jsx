// A credit card drawn entirely in CSS: finish, EMV chip, embossed number,
// and a back with the card's key terms. Built from <span>s (styled as
// blocks) because it often sits inside a <button>, which only allows
// phrasing content. It's decoration: the element that
// holds it (a button in the hand, a list item in the draft) carries the
// accessible name, so the card itself is hidden from assistive technology.
import { useRef } from "react";
import { hashString } from "../game/deal.js";
import { earningLines, feeLines, creditLines } from "../game/describe.js";
import "./CreditCard.css";

// A made-up number that starts with 00, so it can't look like a real one.
function fakeNumber(id) {
  const digits = String(hashString(id)).padStart(10, "7") + String(hashString(`${id}!`)).padStart(10, "3");
  const n = `00${digits}`.slice(0, 16);
  return n.match(/.{4}/g).join(" ");
}

function expiry(id) {
  const h = hashString(`${id}#exp`);
  return `${String((h % 12) + 1).padStart(2, "0")}/${29 + (h % 4)}`;
}

// What's printed on the front: the brand top left (a co-brand card shows
// the airline or hotel, as real ones do) and the product name without it.
export function cardFace(card) {
  const brand = card.issuer.includes(" for ") ? card.issuer.split(" for ")[1] : card.issuer;
  const prefix = [brand, brand === "American Express" ? "Amex" : null].find((p) => p && card.name.startsWith(`${p} `));
  const product = prefix ? card.name.slice(prefix.length + 1) : card.name;
  return { brand, product };
}

export default function CreditCard({ card, config, flipped = false, interactive = false, className = "", style }) {
  const ref = useRef(null);

  // Pointer position (0-1) drives the tilt and the moving sheen.
  function onPointerMove(e) {
    if (!interactive || e.pointerType === "touch") return;
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty("--px", ((e.clientX - r.left) / r.width).toFixed(3));
    ref.current.style.setProperty("--py", ((e.clientY - r.top) / r.height).toFixed(3));
    ref.current.dataset.pointer = "on";
  }
  function onPointerLeave() {
    if (!ref.current) return;
    ref.current.style.removeProperty("--px");
    ref.current.style.removeProperty("--py");
    delete ref.current.dataset.pointer;
  }

  const { brand, product } = cardFace(card);
  const back = config ? earningLines(card, config).filter((l) => !l.startsWith("  ")).slice(0, 4) : [];
  const credits = creditLines(card);

  return (
    <span
      ref={ref}
      className={`cc ${className}`}
      data-finish={card.finish}
      data-flipped={flipped || undefined}
      style={{ ...(card.color ? { "--card-color": card.color } : {}), ...style }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      aria-hidden="true"
    >
      <span className="cc-inner">
        <span className="cc-face cc-front">
          <span className="cc-issuer">{brand}</span>
          <span className="cc-chip" />
          <span className="cc-wave" />
          <span className="cc-number">{fakeNumber(card.id)}</span>
          <span className="cc-holder">
            <span className="cc-thru">good thru {expiry(card.id)}</span>
            player one
          </span>
          <span className="cc-name">{product}</span>
        </span>
        <span className="cc-face cc-back">
          <span className="cc-stripe" />
          <span className="cc-terms">
            {back.map((line) => (
              <span key={line}>{line}</span>
            ))}
            {credits.length > 0 && <span>+ {credits.length === 1 ? credits[0] : `${credits.length} credits`}</span>}
            <span className="cc-fee">{feeLines(card)[0]}</span>
          </span>
          <span className="cc-sign">{card.name}</span>
        </span>
      </span>
    </span>
  );
}
