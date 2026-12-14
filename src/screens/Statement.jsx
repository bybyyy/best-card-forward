// The year-end statement: a thermal receipt that prints line by line, one
// section per card ending in a KEEP / DOWNGRADE / CANCEL stamp, then the
// purchases where another card in your wallet would have done better.
import { useEffect, useMemo, useState } from "react";
import { local } from "../api/storage.js";
import { merchantName, PurchaseAmount } from "../components/purchaseText.jsx";
import { buildStatement } from "../game/hindsight.js";
import { formatUSD } from "../game/money.js";
import { motionAllowed, useSettings } from "../settings.jsx";
import { play } from "../sound.js";
import "./Statement.css";

function verdictText(verdict, card) {
  if (verdict === "KEEP") {
    return card.annualFee > 0 ? "Worth its fee." : "Beat a plain 1.5% card on what you put on it.";
  }
  if (verdict === "DOWNGRADE") return "Worth it, but not with its annual fee.";
  return "A plain no-fee 1.5% card would have done better.";
}

// A receipt line: label on the left, amount on the right, dotted leader.
function Line({ i, label, value, strong, className = "" }) {
  return (
    <p className={`r-line ${strong ? "strong" : ""} ${className}`} style={{ "--i": i }}>
      <span>{label}</span>
      <span className="r-leader" aria-hidden="true" />
      <span>{value}</span>
    </p>
  );
}

export default function Statement({ state, dispatch }) {
  const { wallet, history, seed, home, mode, snapshotOnly } = state;
  const statement = useMemo(() => buildStatement(wallet, history), [wallet, history]);
  const { totals } = statement;
  const cardName = (id) => wallet.find((c) => c.id === id).name;
  const [shareNote, setShareNote] = useState(null);
  const { sound } = useSettings();

  // A thud for each stamp, when it lands (print step 55ms per line + 150ms).
  useEffect(() => {
    if (!motionAllowed()) {
      play("stamp", { enabled: sound });
      return;
    }
    document.querySelectorAll(".receipt .stamp").forEach((el) => {
      const i = Number(el.style.getPropertyValue("--i")) || 0;
      play("stamp", { enabled: sound, delay: (i * 55 + 150) / 1000 });
    });
    // play once when the statement prints
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const best = local.get("bcf:best:v2");
    if (!best || totals.net > best.net) {
      local.set("bcf:best:v2", { net: totals.net, seed, date: new Date().toISOString().slice(0, 10) });
    }
    local.set("bcf:lastWallet", wallet.map((c) => c.id));
  }, [totals.net, seed, wallet]);

  async function share() {
    const url = `${window.location.origin}${window.location.pathname}?seed=${seed}`;
    const text = `My year in Best Card Forward: ${formatUSD(totals.net)} net. Same purchases, your wallet:`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Best Card Forward", text, url });
        return;
      } catch (err) {
        if (err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setShareNote("Link copied.");
    } catch {
      setShareNote(`Copy this link: ${url}`);
    }
  }

  const back = totals.rewards + totals.welcome + totals.creditsUsed;
  const fees = totals.annualFees + totals.fxFees;
  let n = 0; // line counter for the print-out delay

  return (
    <main className="screen statement-screen">
      <h1 className="statement-headline" tabIndex={-1}>
        You paid {formatUSD(fees)} in fees and got {formatUSD(back)} back.
      </h1>

      <article className="receipt paper mono" aria-label="Year-end statement">
        <header className="r-head" style={{ "--i": n++ }}>
          <p className="r-title">BEST CARD FORWARD</p>
          <p>YEAR-END STATEMENT</p>
          <p>
            year {seed} · {history.length} purchases
          </p>
        </header>

        {statement.cards.map(({ card, ledger, value, baseline, verdict }) => (
          <section key={card.id} className="r-card">
            <details open>
              <summary style={{ "--i": n++ }}>
                <span className="r-card-name">{card.name}</span>
                <span className="r-leader" aria-hidden="true" />
                <span>{formatUSD(value.net)}</span>
              </summary>
              <Line i={n++} label="Spent on it" value={formatUSD(ledger.spend)} />
              <Line i={n++} label="Rewards" value={formatUSD(value.rewards)} />
              {value.welcome > 0 && <Line i={n++} label="Welcome bonus" value={formatUSD(value.welcome)} />}
              {(card.credits ?? []).length > 0 && (
                <>
                  <Line i={n++} label="Credits used" value={formatUSD(value.creditsUsed)} />
                  <Line i={n++} label="Credits wasted" value={formatUSD(value.creditsWasted)} className="dim" />
                </>
              )}
              {value.fxFees > 0 && <Line i={n++} label="Foreign fees" value={`−${formatUSD(value.fxFees)}`} />}
              {value.annualFee > 0 && <Line i={n++} label="Annual fee" value={`−${formatUSD(value.annualFee)}`} />}
              <Line i={n++} label="A 1.5% card would give" value={formatUSD(baseline)} className="dim" />
            </details>
            <div className="r-verdict">
              <p className="r-why">{verdictText(verdict, card)}</p>
              <p className="stamp" data-verdict={verdict} style={{ "--i": n++ }}>
                {verdict}
              </p>
            </div>
          </section>
        ))}

        <section className="r-totals">
          <Line i={n++} label="Back to you" value={formatUSD(back)} />
          <Line i={n++} label="Fees" value={`−${formatUSD(fees)}`} />
          <Line i={n++} label="NET" value={formatUSD(totals.net)} strong />
          <Line i={n++} label="No-fee 1.5% card" value={formatUSD(statement.baseline)} className="dim" />
          <Line i={n++} label="Best card every time" value={formatUSD(statement.hindsight.net)} className="dim" />
        </section>

        <section className="r-misses">
          <p className="r-section" style={{ "--i": n++ }}>
            YOUR MOST EXPENSIVE PICKS
          </p>
          {statement.worstMisses.length === 0 ? (
            <p className="r-line" style={{ "--i": n++ }}>
              None. Best card in the wallet, every time.
            </p>
          ) : (
            <ol>
              {statement.worstMisses.map((m) => (
                <li key={m.purchase.id} className="r-miss" style={{ "--i": n++ }}>
                  <span className="r-miss-what">
                    {merchantName(m.purchase)} · <PurchaseAmount purchase={m.purchase} />
                  </span>
                  <span>
                    used {cardName(m.chosenId)}; {cardName(m.bestId)} was worth{" "}
                    <strong>{formatUSD(m.lost)}</strong> more
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <p className="r-foot small" style={{ "--i": n++ }}>
          Verdicts leave out welcome bonuses: they pay once, so they can't justify next year's fee.
          <br />
          THANK YOU FOR SHOPPING
        </p>
      </article>

      <div className="statement-actions">
        <button type="button" className="primary big" onClick={() => dispatch({ type: "QUIT" })}>
          Play again
        </button>
        <button type="button" onClick={() => dispatch({ type: "SETUP", game: { seed, home, mode, snapshotOnly } })}>
          Same year, different wallet
        </button>
        <button type="button" onClick={share}>
          Share this year
        </button>
      </div>
      {shareNote && (
        <p role="status" className="share-note">
          {shareNote}
        </p>
      )}
    </main>
  );
}
