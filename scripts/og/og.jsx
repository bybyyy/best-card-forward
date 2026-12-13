// The 1200x630 social preview image, drawn with the game's own CSS cards.
// Rendered by `npm run og` (headless Chrome screenshot of this page).
import { createRoot } from "react-dom/client";
import "@fontsource-variable/instrument-sans/wdth.css";
import "@fontsource-variable/martian-mono/wdth.css";
import "../../src/styles/tokens.css";
import "../../src/styles/base.css";
import CreditCard from "../../src/components/CreditCard.jsx";
import cards from "../../public/data/cards.json";

const SHOWN = ["northvale-encore", "pellham-tableside", "corvane-quarterly", "ashbury-meridian"];

function Og() {
  return (
    <div className="og">
      <div className="og-text">
        <p className="eyebrow">A credit card game</p>
        <h1>Best Card Forward</h1>
        <p>Draft a wallet. Spend a year at real businesses in real cities. Did your cards earn their fees?</p>
      </div>
      <div className="og-fan">
        {SHOWN.map((id, i) => (
          <CreditCard key={id} card={cards.find((c) => c.id === id)} style={{ "--i": i }} />
        ))}
      </div>
    </div>
  );
}

const style = document.createElement("style");
style.textContent = `
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; }
  .og { display: grid; grid-template-columns: 560px 1fr; align-items: center; gap: 20px;
        width: 1200px; height: 630px; padding: 0 0 0 72px; box-sizing: border-box; }
  .og h1 { font-size: 104px; font-stretch: 76%; line-height: 0.9; margin: 14px 0 26px; letter-spacing: -0.02em; }
  .og .eyebrow { font-size: 18px; }
  .og-text p:last-child { font-size: 28px; line-height: 1.3; margin: 0; max-width: 470px; }
  .og-fan { position: relative; height: 630px; }
  .og-fan .cc { position: absolute; width: 400px; left: calc(10px + var(--i) * 58px); top: calc(70px + var(--i) * 92px);
                rotate: calc(-12deg + var(--i) * 6deg); }
`;
document.head.append(style);
createRoot(document.getElementById("root")).render(<Og />);
