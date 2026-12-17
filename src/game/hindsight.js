// The year-end statement: replay what the player did, find the purchases
// where another card in the wallet would have done better, and give each
// card a KEEP / DOWNGRADE / CANCEL verdict.

import { MONTHS, applyPurchase, cardValue, createLedger, endMonth, quote } from "./rules.js";

// The yardstick: a no-fee card paying 1.5% on everything.
export const BASELINE_RATE = 0.015;

export function baselineCents(spendCents) {
  return Math.round(spendCents * BASELINE_RATE);
}

// Highest value wins; on a tie the card listed first in the wallet wins.
export function bestQuote(quotes) {
  return quotes.reduce((best, q) => (q.value > best.value ? q : best));
}

// Play `purchases` (sorted by month) through the rules, letting
// `choose(purchase, quotes, index)` pick a card id for each one. Months are
// closed out as they pass, so credits expire exactly as they do in play;
// `months` is how many the game has (12, or 1 for the quick game).
// Returns the final ledgers and, for every purchase, what each card would
// have done at that moment.
export function simulateYear(cards, purchases, choose, months = MONTHS) {
  const byId = Object.fromEntries(cards.map((c) => [c.id, c]));
  let ledgers = Object.fromEntries(cards.map((c) => [c.id, createLedger(c)]));
  const steps = [];
  let month = 0;

  const closeMonthsBefore = (target) => {
    for (; month < target; month++) {
      const next = {};
      for (const card of cards) next[card.id] = endMonth(card, ledgers[card.id], month).ledger;
      ledgers = next;
    }
  };

  purchases.forEach((purchase, index) => {
    if (purchase.month < month) {
      throw new Error(`Purchase ${purchase.id} is out of month order`);
    }
    closeMonthsBefore(purchase.month);
    const quotes = cards.map((card) => quote(card, ledgers[card.id], purchase));
    const cardId = choose(purchase, quotes, index);
    if (!byId[cardId]) throw new Error(`Unknown card "${cardId}" for purchase ${purchase.id}`);
    const { ledger } = applyPurchase(byId[cardId], ledgers[cardId], purchase);
    ledgers = { ...ledgers, [cardId]: ledger };
    steps.push({ purchase, cardId, quotes });
  });
  closeMonthsBefore(months);

  return { ledgers, steps };
}

// For each purchase: how much better the best card in the wallet would
// have done, given everything the player had done up to that moment
// (caps already used, credits already spent). Sorted worst first.
export function findMisses(steps) {
  return steps
    .map(({ purchase, cardId, quotes }) => {
      const chosen = quotes.find((q) => q.cardId === cardId);
      const best = bestQuote(quotes);
      return {
        purchase,
        chosenId: cardId,
        bestId: best.cardId,
        lost: best.value - chosen.value, // cents, may be fractional
        // The same gap before points are rounded to whole points. Two cards
        // paying the same % back can round a fraction of a cent apart (1x at
        // 1.5¢ vs 1.5x at 1¢ on $86.75: 87 points = 130.5¢ vs 130 points =
        // 130¢); that's rounding, not a worse pick.
        exactLost: best.exactValue - chosen.exactValue,
      };
    })
    .filter((m) => m.lost >= 0.5 && m.exactLost >= 0.5)
    .sort((a, b) => b.lost - a.lost);
}

// The misses in one month, for the month-end recap. Everything paid so far
// is replayed, so each miss is judged exactly as the statement will judge it.
export function monthMisses(cards, history, month) {
  const purchases = history.map((h) => h.purchase);
  const { steps } = simulateYear(cards, purchases, (_, __, i) => history[i].cardId);
  const misses = findMisses(steps.filter((s) => s.purchase.month === month));
  const missed = Math.round(misses.reduce((total, m) => total + m.lost, 0));
  return { missed, misses };
}

// Should you keep this card for next year? The welcome bonus is left out:
// it only pays once, so it can't justify next year's fee.
// KEEP:      the card beat a plain 1.5% card on its own purchases, fee included.
// DOWNGRADE: it only beat the 1.5% card before its fee.
// CANCEL:    it lost even before the fee.
// A card that was never used has nothing to weigh: with a fee it's a CANCEL,
// and without one it costs nothing to keep in the drawer.
export function verdictFor(value, baseline, { used = true } = {}) {
  if (!used) return value.annualFee > 0 ? "CANCEL" : "KEEP";
  const ongoing = value.gross - value.welcome;
  if (ongoing - value.annualFee >= baseline) return "KEEP";
  if (value.annualFee > 0 && ongoing >= baseline) return "DOWNGRADE";
  return "CANCEL";
}

// history: [{ purchase, cardId }] in the order they were paid.
export function buildStatement(cards, history, { missCount = 5, months = MONTHS } = {}) {
  const purchases = history.map((h) => h.purchase);
  const { ledgers, steps } = simulateYear(cards, purchases, (_, __, i) => history[i].cardId, months);

  const misses = findMisses(steps);
  const perCard = cards.map((card) => {
    const ledger = ledgers[card.id];
    const value = cardValue(card, ledger);
    const baseline = baselineCents(ledger.spend);
    const used = ledger.purchaseCount > 0;
    return {
      card,
      ledger,
      value,
      baseline,
      used,
      // Purchases where this card was the best one in the wallet and wasn't used.
      missedOn: misses.filter((m) => m.bestId === card.id).length,
      verdict: verdictFor(value, baseline, { used }),
    };
  });

  const sum = (key) => perCard.reduce((total, c) => total + c.value[key], 0);
  const spend = purchases.reduce((total, p) => total + p.usdCents, 0);
  const missedTotal = Math.round(misses.reduce((total, m) => total + m.lost, 0));
  const net = sum("net");

  return {
    cards: perCard,
    totals: {
      spend,
      rewards: sum("rewards"),
      welcome: sum("welcome"),
      creditsUsed: sum("creditsUsed"),
      creditsWasted: sum("creditsWasted"),
      fxFees: sum("fxFees"),
      annualFees: sum("annualFee"),
      net,
    },
    baseline: baselineCents(spend),
    // "Best card at every register": your year plus everything you missed.
    hindsight: { missed: missedTotal, net: net + missedTotal },
    worstMisses: misses.slice(0, missCount),
    steps,
  };
}
