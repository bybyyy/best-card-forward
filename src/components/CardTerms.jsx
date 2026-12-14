// A card's terms as text. Week 3 turns this into the back of the CSS card.
import { creditLines, earningLines, feeLines, pointValueText, realWelcomeLine, welcomeLine } from "../game/describe.js";

export default function CardTerms({ card, config }) {
  const welcome = welcomeLine(card);
  const credits = creditLines(card);
  return (
    <div className="terms">
      <ul>
        {earningLines(card, config).map((line) => (
          <li key={line} className={line.startsWith("  ") ? "sub" : undefined}>
            {line.trim()}
          </li>
        ))}
      </ul>
      {credits.length > 0 && (
        <ul>
          {credits.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {welcome && (
        <p>
          Welcome bonus: {welcome}
          {realWelcomeLine(card) && <span className="muted"> ({realWelcomeLine(card)}; scaled to the game's spending)</span>}
        </p>
      )}
      <p className="muted">
        {feeLines(card).join(" · ")} · {pointValueText(card)}
      </p>
    </div>
  );
}
