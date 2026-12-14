// The quick game: one month at home with a few more purchases than a month
// of the full year. A month can't carry a whole annual fee or a whole year's
// credits, so each card is cut to one month's share of its year: the fee
// and every credit are divided down to a month, caps likewise. Welcome
// bonuses are left out: they pay once, not every month.
import { formatUSD } from "./money.js";

export const QUICK_PURCHASES = 12;

const PER_YEAR = { monthly: 12, quarterly: 4, semiannual: 2, annual: 1 };

// A year's worth of cents -> one month's share, rounded to the cent.
const monthOf = (yearCents) => Math.round(yearCents / 12);

export function monthShare(card) {
  // eslint-disable-next-line no-unused-vars
  const { welcome, ...rest } = card;
  const caps = card.caps
    ? Object.fromEntries(Object.entries(card.caps).map(([category, cap]) => [category, monthOf(cap)]))
    : undefined;
  const rotating = card.rotating && {
    ...card.rotating,
    capPerQuarter: card.rotating.capPerQuarter == null ? null : Math.round(card.rotating.capPerQuarter / 3),
  };
  const credits = (card.credits ?? []).map((credit) => {
    const amount = monthOf(credit.amount * (PER_YEAR[credit.period] ?? 1));
    const what = credit.label.replace(/^\$[\d,.]+ (monthly |quarterly |semiannual |annual )?/, "");
    return { ...credit, amount, period: "monthly", label: `${formatUSD(amount)} monthly ${what}`, full: credit.label };
  });
  return {
    ...rest,
    ...(caps ? { caps } : {}),
    ...(rotating ? { rotating } : {}),
    credits,
    annualFee: monthOf(card.annualFee ?? 0),
    fullAnnualFee: card.annualFee ?? 0,
    monthShare: true,
  };
}
