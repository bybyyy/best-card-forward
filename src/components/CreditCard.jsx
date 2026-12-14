// A credit card: the front is the issuer's own card art (public/cards/<id>.webp),
// and if that image can't load it falls back to a front drawn in CSS (finish,
// EMV chip, embossed number). The back, with the card's key terms, is CSS. Built from <span>s (styled as
// blocks) because it often sits inside a <button>, which only allows
// phrasing content. It's decoration: the element that
// holds it (a button in the hand, a list item in the draft) carries the
// accessible name, so the card itself is hidden from assistive technology.
import { useRef, useState } from "react";
import { hashString } from "../game/deal.js";
import { backLines } from "../game/describe.js";
import "./CreditCard.css";

const BASE = import.meta.env?.BASE_URL ?? "/";

// Dark or light text for a back in `hex`, whichever reads better
// (WCAG relative luminance).
function inkFor(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.2 ? "oklch(0.2 0.02 70)" : "oklch(0.97 0.01 90)";
}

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
  const [artFailed, setArtFailed] = useState(false);
  const art = artFailed ? null : `${BASE}cards/${card.id}.webp`;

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
  const back = config ? backLines(card, config) : null;
  // With the issuer's art on the front, the back takes the art's main color.
  const artBack = art && card.artColor ? { "--art-color": card.artColor, "--art-ink": inkFor(card.artColor) } : {};

  return (
    <span
      ref={ref}
      className={`cc ${className}`}
      data-finish={card.finish}
      data-flipped={flipped || undefined}
      data-art-color={art && card.artColor ? "" : undefined}
      style={{ ...(card.color ? { "--card-color": card.color } : {}), ...artBack, ...style }}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      aria-hidden="true"
    >
      <span className="cc-inner">
        <span className="cc-face cc-front" data-art={art ? "" : undefined}>
          {art ? (
            <img className="cc-art" src={art} alt="" draggable={false} decoding="async" onError={() => setArtFailed(true)} />
          ) : (
            <>
              <span className="cc-issuer">{brand}</span>
              <span className="cc-chip" />
              <span className="cc-wave" />
              <span className="cc-number">{fakeNumber(card.id)}</span>
              <span className="cc-holder">
                <span className="cc-thru">good thru {expiry(card.id)}</span>
                player one
              </span>
              <span className="cc-name">{product}</span>
            </>
          )}
        </span>
        <span className="cc-face cc-back">
          <span className="cc-stripe" />
          {back && (
            <span className="cc-terms">
              {back.rates.map((line) => (
                <span key={line}>{line}</span>
              ))}
              <span className="cc-fee">{back.fee}</span>
            </span>
          )}
        </span>
      </span>
    </span>
  );
}
