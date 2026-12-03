// The year-end statement: what each card was worth, the verdicts, and the
// purchases where another card in your wallet would have done better.
import { useEffect, useMemo, useState } from "react";
import { local } from "../api/storage.js";
import { buildStatement } from "../game/hindsight.js";
import { formatUSD } from "../game/money.js";
import { PurchaseAmount, merchantName } from "./Table.jsx";

function verdictText(verdict, card) {
  if (verdict === "KEEP") {
    return card.annualFee > 0 ? "Worth its fee." : "Beat a plain 1.5% card on what you put on it.";
  }
  if (verdict === "DOWNGRADE") return "Worth it, but not with its annual fee.";
  return "A plain no-fee 1.5% card would have done better.";
}

export default function Statement({ state, dispatch }) {
  const { wallet, history, seed, home, mode, snapshotOnly } = state;
  const statement = useMemo(() => buildStatement(wallet, history), [wallet, history]);
  const { totals } = statement;
  const cardName = (id) => wallet.find((c) => c.id === id).name;
  const [shareNote, setShareNote] = useState(null);

  useEffect(() => {
    const best = local.get("bcf:best");
    if (!best || totals.net > best.net) {
      local.set("bcf:best", { net: totals.net, seed, date: new Date().toISOString().slice(0, 10) });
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

  return (
    <main className="screen wide">
      <p className="eyebrow">Year-end statement · year {seed}</p>
      <h1>
        You paid {formatUSD(totals.annualFees + totals.fxFees)} in fees and got{" "}
        {formatUSD(totals.rewards + totals.welcome + totals.creditsUsed)} back.
      </h1>
      <p className="lede">
        Net: <strong>{formatUSD(totals.net)}</strong>. A plain no-fee 1.5% card would have earned{" "}
        {formatUSD(statement.baseline)} on the same {formatUSD(totals.spend)} of spending. With the best
        card from your wallet at every register, you'd have netted {formatUSD(statement.hindsight.net)}.
      </p>

      <section>
        <h2>Card by card</h2>
        <table className="statement">
          <thead>
            <tr>
              <th scope="col">Card</th>
              <th scope="col">Spent on it</th>
              <th scope="col">Rewards</th>
              <th scope="col">Welcome</th>
              <th scope="col">Credits used</th>
              <th scope="col">Credits wasted</th>
              <th scope="col">Fees</th>
              <th scope="col">Net</th>
              <th scope="col">Verdict</th>
            </tr>
          </thead>
          <tbody>
            {statement.cards.map(({ card, ledger, value, baseline, verdict }) => (
              <tr key={card.id}>
                <th scope="row">{card.name}</th>
                <td>{formatUSD(ledger.spend)}</td>
                <td>{formatUSD(value.rewards)}</td>
                <td>{formatUSD(value.welcome)}</td>
                <td>{formatUSD(value.creditsUsed)}</td>
                <td>{formatUSD(value.creditsWasted)}</td>
                <td>{formatUSD(value.annualFee + value.fxFees)}</td>
                <td>
                  <strong>{formatUSD(value.net)}</strong>
                </td>
                <td>
                  <strong>{verdict}</strong>
                  <br />
                  <span className="small muted">
                    {verdictText(verdict, card)} (1.5% would be {formatUSD(baseline)})
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="small muted">
          Verdicts leave out the welcome bonus: it only pays once, so it can't justify next year's fee.
        </p>
      </section>

      <section>
        <h2>Your most expensive picks</h2>
        {statement.worstMisses.length === 0 ? (
          <p>None. You used the best card in your wallet every time.</p>
        ) : (
          <ol>
            {statement.worstMisses.map((m) => (
              <li key={m.purchase.id}>
                {merchantName(m.purchase)}, <PurchaseAmount purchase={m.purchase} />: you used{" "}
                {cardName(m.chosenId)}, but {cardName(m.bestId)} was worth {formatUSD(m.lost)} more.
              </li>
            ))}
          </ol>
        )}
      </section>

      <p>
        <button type="button" className="primary" onClick={() => dispatch({ type: "QUIT" })}>
          Play again
        </button>{" "}
        <button
          type="button"
          onClick={() => dispatch({ type: "SETUP", game: { seed, home, mode, snapshotOnly } })}
        >
          Same year, different wallet
        </button>{" "}
        <button type="button" onClick={share}>
          Share this year
        </button>
      </p>
      {shareNote && <p role="status">{shareNote}</p>}
    </main>
  );
}
