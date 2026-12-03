// Between months: what you paid this month, which credits went unused,
// and where you're going next.
import Postcard, { MONTH_NAMES } from "../components/Postcard.jsx";
import { formatUSD } from "../game/money.js";
import { MONTHS } from "../game/rules.js";
import { PurchaseAmount, merchantName } from "./Table.jsx";

export default function MonthEnd({ state, dispatch }) {
  const { month, wallet, history, expired, itinerary } = state;
  const cardName = (id) => wallet.find((c) => c.id === id).name;
  const thisMonth = history.filter((h) => h.purchase.month === month);
  const wasted = expired.reduce((sum, e) => sum + e.cents, 0);
  const next = itinerary[month + 1];
  const last = month === MONTHS - 1;

  return (
    <main className="screen">
      <p className="eyebrow">End of {MONTH_NAMES[month]}</p>
      <h1>Month {month + 1} of {MONTHS}</h1>

      <section>
        <h2>What you paid</h2>
        <table>
          <tbody>
            {thisMonth.map(({ purchase, cardId }) => (
              <tr key={purchase.id}>
                <td>{merchantName(purchase)}</td>
                <td>
                  <PurchaseAmount purchase={purchase} />
                </td>
                <td>{cardName(cardId)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Credits</h2>
        {expired.length === 0 ? (
          <p>Nothing went to waste this month.</p>
        ) : (
          <>
            <p>These ran out unused, {formatUSD(wasted)} in all:</p>
            <ul>
              {expired.map((e) => (
                <li key={`${e.cardId}-${e.index}`}>
                  {formatUSD(e.cents)} of the {e.label} ({cardName(e.cardId)})
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {next && (
        <section>
          <h2>Next month</h2>
          <Postcard entry={next} />
        </section>
      )}

      <p>
        <button type="button" className="primary" autoFocus onClick={() => dispatch({ type: "NEXT_MONTH" })}>
          {last ? "Print my statement" : `On to ${MONTH_NAMES[month + 1]}`}
        </button>
      </p>
    </main>
  );
}
