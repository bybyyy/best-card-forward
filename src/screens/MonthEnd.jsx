// Between months: the month's receipt (with the purchases where another
// card would have done better), the credits you used, credits that went
// unused tearing off and falling away, and a postcard from where you're
// going next.
import { MONTH_NAMES } from "../components/Postcard.jsx";
import CategoryIcon from "../components/CategoryIcon.jsx";
import Postcard from "../components/Postcard.jsx";
import { merchantName, PurchaseAmount } from "../components/purchaseText.jsx";
import { monthMisses } from "../game/hindsight.js";
import { formatUSD } from "../game/money.js";
import { creditEnds } from "../game/rules.js";
import { useEffect, useMemo } from "react";
import { motionAllowed, useSettings } from "../settings.jsx";
import { play } from "../sound.js";
import "./MonthEnd.css";

export default function MonthEnd({ state, dispatch }) {
  const { month, wallet, history, expired, itinerary } = state;
  const cardName = (id) => wallet.find((c) => c.id === id).name;
  const thisMonth = history.filter((h) => h.purchase.month === month);
  const wasted = expired.reduce((sum, e) => sum + e.cents, 0);
  // Credits used this month, one line per card and credit.
  const used = [];
  for (const { cardId, credits = [] } of thisMonth) {
    for (const c of credits) {
      const line = used.find((u) => u.cardId === cardId && u.index === c.index);
      if (line) line.cents += c.cents;
      else used.push({ cardId, index: c.index, label: c.label, cents: c.cents });
    }
  }
  const usedTotal = used.reduce((sum, u) => sum + u.cents, 0);
  // Only talk about credits if the wallet has some, and only say they were
  // all used if one actually ran out this month.
  const hasCredits = wallet.some((c) => c.credits?.length);
  const creditRanOut = wallet.some((c) => (c.credits ?? []).some((cr) => creditEnds(cr.period, month)));
  const { missed, misses } = useMemo(() => monthMisses(wallet, history, month), [wallet, history, month]);
  const missFor = Object.fromEntries(misses.map((m) => [m.purchase.id, m]));
  const worst = misses[0];
  const next = itinerary[month + 1];
  const months = itinerary.length;
  const last = month === months - 1;
  const { sound } = useSettings();

  // One rip per stub, in step with the tear animation (0.4s + 0.18s each).
  useEffect(() => {
    const moving = motionAllowed();
    expired.forEach((_, i) => {
      if (moving || i === 0) play("tear", { enabled: sound, delay: moving ? 0.48 + i * 0.18 : 0 });
    });
    // play once when the screen opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <main className="screen month-end">
      <p className="eyebrow">{months === 1 ? "Your month" : `Month ${month + 1} of ${months}`}</p>
      <h1 tabIndex={-1}>End of {MONTH_NAMES[month]}</h1>

      <section className="month-receipt paper mono" aria-label={`${MONTH_NAMES[month]} payments`}>
        <table>
          <tbody>
            {thisMonth.map(({ purchase, cardId }) => {
              const miss = missFor[purchase.id];
              return (
                <tr key={purchase.id} className={miss ? "missed" : undefined}>
                  <th scope="row">
                    <CategoryIcon category={purchase.category} className="r-icon" />
                    {merchantName(purchase)}
                  </th>
                  <td className="amt">
                    <PurchaseAmount purchase={purchase} />
                  </td>
                  <td className="card">
                    {cardName(cardId)}
                    {miss && (
                      <span className="better">
                        {cardName(miss.bestId)}: +{formatUSD(miss.lost)}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </section>

      <section className="misses" aria-label="Value missed this month">
        {misses.length === 0 ? (
          <p className="no-misses">Best card in the wallet for every purchase this month.</p>
        ) : (
          <>
            <h2>{formatUSD(missed)} left on the table</h2>
            <p className="worst-miss">
              Biggest miss: {merchantName(worst.purchase)}, paid with {cardName(worst.chosenId)}.{" "}
              {cardName(worst.bestId)} was worth <strong>{formatUSD(worst.lost)}</strong> more.
            </p>
          </>
        )}
      </section>

      {hasCredits && (
        <section className="used" aria-label="Credits used">
          {used.length === 0 ? (
            <p className="none-used">No credits used this month.</p>
          ) : (
            <>
              <h2>{formatUSD(usedTotal)} in credits used</h2>
              <ul className="used-stubs">
                {used.map((u) => (
                  <li key={`${u.cardId}-${u.index}`} className="used-stub">
                    <span className="mono used-amount">{formatUSD(u.cents)}</span>
                    <span>
                      {u.label}
                      <span className="torn-card"> · {cardName(u.cardId)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {(expired.length > 0 || creditRanOut) && (
        <section className="expired" aria-label="Credits not used">
          {expired.length === 0 ? (
            <p className="all-used">Every credit that ran out this month got used.</p>
          ) : (
            <>
              <h2>
                {formatUSD(wasted)} in credits went unused
              </h2>
              <ul className="torn">
                {expired.map((e, i) => (
                  <li key={`${e.cardId}-${e.index}`} className="torn-stub" style={{ "--i": i }}>
                    <span className="mono torn-amount">{formatUSD(e.cents)}</span>
                    <span>
                      {e.label}
                      <span className="torn-card"> · {cardName(e.cardId)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}

      {next && (
        <section aria-label="Next month">
          <h2>Next stop</h2>
          <Postcard entry={next} />
        </section>
      )}

      <p className="month-next">
        <button type="button" className="primary big" onClick={() => dispatch({ type: "NEXT_MONTH" })}>
          {last ? "Print my statement" : `On to ${MONTH_NAMES[month + 1]}`}
        </button>
      </p>
    </main>
  );
}
