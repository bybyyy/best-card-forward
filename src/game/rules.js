// Game rules: pure functions, no React. Every function returns new objects
// and never mutates its arguments, so the reducer can call them directly.
//
// A card (one entry of public/data/cards.json), money in USD cents:
//   id, name, issuer, finish, blurb, currency      display only
//   artColor       the main color of the card art (#rrggbb), for its back
//   annualFee      cents, charged when the game starts
//   pointValue     cents per point (cash back = 1)
//   baseRate       points per dollar on anything without a bonus
//   multipliers    { category: points per dollar }
//   caps           { category: annual spend cap in cents for that bonus }
//   rotating       optional { rate, capPerQuarter, quarters: [[cats] x4] }
//   credits        [{ label, amount, period, category }]
//                    period: "monthly" | "quarterly" | "semiannual" | "annual"
//                    category: a category, a list of them, or omitted (= any)
//   welcome        optional { spend (cents), months, points }
//   foreignFee     true if the card charges a foreign transaction fee
//   foreignFeeRate optional, the fee as a fraction (default 0.03)
//
// A purchase (from deal.js):
//   { id, month (0-11), category, usdCents, currency, ... }
//
// A ledger is one card's running totals for the year (see createLedger).

import { foreignFeeCents } from "./money.js";

export const MONTHS = 12;
export const CREDIT_PERIODS = ["monthly", "quarterly", "semiannual", "annual"];

export function quarterOf(month) {
  return Math.floor(month / 3);
}

function creditApplies(credit, category) {
  if (credit.category == null) return true;
  return [].concat(credit.category).includes(category);
}

export function createLedger(card) {
  return {
    cardId: card.id,
    annualFee: card.annualFee ?? 0,
    spend: 0,
    purchaseCount: 0,
    spendByCategory: {},
    points: 0, // earned from spending
    welcomePoints: 0,
    bonusSpend: {}, // spend that earned a category bonus, for caps
    rotatingSpend: [0, 0, 0, 0], // spend that earned the rotating rate
    welcomeSpend: 0,
    welcomeEarned: false,
    credits: (card.credits ?? []).map((c) => c.amount), // left this period
    creditsUsed: 0,
    creditsWasted: 0,
    fxFees: 0,
  };
}

// Split a purchase into pieces that each earn one rate, best rate first:
// the rotating 5% (up to its quarterly cap), then the card's category
// bonus (up to its annual cap), then the base rate for the rest.
export function earnSegments(card, ledger, purchase) {
  const { category, usdCents, month } = purchase;
  const base = card.baseRate ?? 1;
  const categoryRate = card.multipliers?.[category] ?? base;
  const segments = [];
  let left = usdCents;

  const take = (cents, rate, kind) => {
    if (cents <= 0) return;
    segments.push({ cents, rate, kind });
    left -= cents;
  };

  const rot = card.rotating;
  if (rot) {
    const q = quarterOf(month);
    if (rot.quarters[q]?.includes(category) && rot.rate > Math.max(categoryRate, base)) {
      const room =
        rot.capPerQuarter == null
          ? Infinity
          : Math.max(0, rot.capPerQuarter - ledger.rotatingSpend[q]);
      take(Math.min(left, room), rot.rate, "rotating");
    }
  }

  if (categoryRate > base && left > 0) {
    const cap = card.caps?.[category];
    const room =
      cap == null ? Infinity : Math.max(0, cap - (ledger.bonusSpend[category] ?? 0));
    take(Math.min(left, room), categoryRate, "category");
  }

  take(left, base, "base");
  return segments;
}

function chargesForeignFee(card, purchase) {
  return Boolean(card.foreignFee) && purchase.currency !== "USD";
}

// What paying `purchase` with `card` would do, without doing it.
// `value` (in cents, may be fractional) is what the terminal shows and what
// hindsight compares: points value + credits applied - foreign fee.
// The welcome bonus is reported separately and is NOT part of `value`,
// because it comes from the whole run of spending, not this one purchase.
export function quote(card, ledger, purchase) {
  const segments = earnSegments(card, ledger, purchase);
  const exactPoints = segments.reduce((sum, s) => sum + s.cents * s.rate, 0) / 100;
  const points = Math.round(exactPoints);
  const pointValue = card.pointValue ?? 1;

  let uncovered = purchase.usdCents;
  const credits = [];
  (card.credits ?? []).forEach((credit, index) => {
    if (uncovered <= 0 || !creditApplies(credit, purchase.category)) return;
    const cents = Math.min(uncovered, ledger.credits[index]);
    if (cents <= 0) return;
    credits.push({ index, label: credit.label, cents });
    uncovered -= cents;
  });
  const creditCents = credits.reduce((sum, c) => sum + c.cents, 0);

  const fxFee = chargesForeignFee(card, purchase) ? foreignFeeCents(purchase.usdCents, card.foreignFeeRate) : 0;

  const w = card.welcome;
  const countsForWelcome = Boolean(w) && !ledger.welcomeEarned && purchase.month < w.months;
  const welcomePoints =
    countsForWelcome && ledger.welcomeSpend + purchase.usdCents >= w.spend ? w.points : 0;

  const pointsValue = points * pointValue;
  return {
    cardId: card.id,
    segments,
    points,
    pointsValue,
    credits,
    creditCents,
    fxFee,
    countsForWelcome,
    welcomePoints,
    welcomeValue: welcomePoints * pointValue,
    value: pointsValue + creditCents - fxFee,
    // `value` before points are rounded to whole points; hindsight uses it
    // to tell a worse pick from a rounding difference.
    exactValue: exactPoints * pointValue + creditCents - fxFee,
  };
}

// Pay `purchase` with `card`. Returns the updated ledger and the quote,
// which doubles as the terminal's receipt for this payment.
export function applyPurchase(card, ledger, purchase) {
  const q = quote(card, ledger, purchase);
  const cents = purchase.usdCents;
  const next = {
    ...ledger,
    spendByCategory: { ...ledger.spendByCategory },
    bonusSpend: { ...ledger.bonusSpend },
    rotatingSpend: [...ledger.rotatingSpend],
    credits: [...ledger.credits],
  };

  next.spend += cents;
  next.purchaseCount += 1;
  next.spendByCategory[purchase.category] =
    (next.spendByCategory[purchase.category] ?? 0) + cents;
  next.points += q.points;

  for (const s of q.segments) {
    if (s.kind === "category") {
      next.bonusSpend[purchase.category] = (next.bonusSpend[purchase.category] ?? 0) + s.cents;
    } else if (s.kind === "rotating") {
      next.rotatingSpend[quarterOf(purchase.month)] += s.cents;
    }
  }

  for (const c of q.credits) {
    next.credits[c.index] -= c.cents;
    next.creditsUsed += c.cents;
  }

  next.fxFees += q.fxFee;

  if (q.countsForWelcome) {
    next.welcomeSpend += cents;
    if (q.welcomePoints > 0) {
      next.welcomeEarned = true;
      next.welcomePoints = q.welcomePoints;
    }
  }

  return { ledger: next, receipt: q };
}

// Close out `month` (0-11) for one card: credits whose period ends now
// expire (anything left is wasted) and refill for the next period.
// `expired` lists the credits that tear off, for the month-end animation.
// Does a credit with this period run out at the end of `month` (0-11)?
export function creditEnds(period, month) {
  switch (period) {
    case "monthly":
      return true;
    case "quarterly":
      return month % 3 === 2;
    case "semiannual":
      return month % 6 === 5;
    default:
      return month === MONTHS - 1;
  }
}

export function endMonth(card, ledger, month) {
  const yearOver = month === MONTHS - 1;
  const credits = [...ledger.credits];
  const expired = [];

  (card.credits ?? []).forEach((credit, index) => {
    if (!creditEnds(credit.period, month)) return;
    if (credits[index] > 0) {
      expired.push({ index, label: credit.label, cents: credits[index] });
    }
    credits[index] = yearOver ? 0 : credit.amount;
  });

  const wasted = expired.reduce((sum, e) => sum + e.cents, 0);
  return {
    ledger: { ...ledger, credits, creditsWasted: ledger.creditsWasted + wasted },
    expired,
  };
}

// Progress toward the welcome bonus, for the quest meter.
// `month` is the month being played now.
export function welcomeProgress(card, ledger, month) {
  const w = card.welcome;
  if (!w) return null;
  return {
    spend: ledger.welcomeSpend,
    target: w.spend,
    points: w.points,
    monthsLeft: Math.max(0, w.months - month),
    earned: ledger.welcomeEarned,
    missed: !ledger.welcomeEarned && month >= w.months,
  };
}

// A card's year in cents. `gross` is everything it gave you before its fee.
export function cardValue(card, ledger) {
  const pointValue = card.pointValue ?? 1;
  const rewards = Math.round(ledger.points * pointValue);
  const welcome = Math.round(ledger.welcomePoints * pointValue);
  const gross = rewards + welcome + ledger.creditsUsed - ledger.fxFees;
  return {
    rewards,
    welcome,
    creditsUsed: ledger.creditsUsed,
    creditsWasted: ledger.creditsWasted,
    fxFees: ledger.fxFees,
    annualFee: ledger.annualFee,
    gross,
    net: gross - ledger.annualFee,
  };
}

// ---- Checking cards.json -------------------------------------------------

const isCents = (n) => Number.isInteger(n) && n >= 0;
const isPositive = (n) => typeof n === "number" && Number.isFinite(n) && n > 0;

// Returns a list of readable problems with one card ([] if it's fine).
// Pass `categories` (the keys of categories.json) to also catch typos.
export function validateCard(card, categories = null) {
  const errors = [];
  const where = `card "${card?.id ?? "?"}"`;
  const bad = (msg) => errors.push(`${where}: ${msg}`);
  const knownCategory = (cat, field) => {
    if (categories && !categories.includes(cat)) bad(`${field} uses unknown category "${cat}"`);
  };

  if (typeof card?.id !== "string" || !card.id) bad("needs a string id");
  if (typeof card?.name !== "string" || !card.name) bad("needs a name");
  if (!isCents(card?.annualFee)) bad("annualFee must be whole cents (e.g. 9500 for $95)");
  if (!isPositive(card?.pointValue)) bad("pointValue must be a positive number of cents");
  if (!(typeof card?.baseRate === "number" && card.baseRate >= 0)) bad("baseRate must be a number");
  if (typeof card?.foreignFee !== "boolean") bad("foreignFee must be true or false");
  if (card?.artColor != null && !/^#[0-9a-f]{6}$/i.test(card.artColor)) bad("artColor must be a #rrggbb color");
  if (card?.foreignFeeRate != null && !(card.foreignFeeRate > 0 && card.foreignFeeRate < 0.1)) {
    bad("foreignFeeRate must be a fraction like 0.027");
  }

  for (const [cat, rate] of Object.entries(card?.multipliers ?? {})) {
    knownCategory(cat, "multipliers");
    if (!isPositive(rate)) bad(`multiplier for ${cat} must be a positive number`);
  }
  for (const [cat, cap] of Object.entries(card?.caps ?? {})) {
    knownCategory(cat, "caps");
    if (!isCents(cap)) bad(`cap for ${cat} must be whole cents`);
    if (card.multipliers?.[cat] == null) bad(`cap for ${cat} has no matching multiplier`);
  }

  (card?.credits ?? []).forEach((credit, i) => {
    if (!credit.label) bad(`credit ${i} needs a label`);
    if (!isCents(credit.amount) || credit.amount === 0) bad(`credit ${i} amount must be whole cents`);
    if (!CREDIT_PERIODS.includes(credit.period)) {
      bad(`credit ${i} period must be one of ${CREDIT_PERIODS.join(", ")}`);
    }
    if (credit.category != null) {
      [].concat(credit.category).forEach((cat) => knownCategory(cat, `credit ${i}`));
    }
  });

  const w = card?.welcome;
  if (w != null) {
    if (!isCents(w.spend)) bad("welcome.spend must be whole cents");
    if (!(Number.isInteger(w.months) && w.months >= 1 && w.months <= MONTHS)) {
      bad("welcome.months must be 1-12");
    }
    if (!(Number.isInteger(w.points) && w.points > 0)) bad("welcome.points must be a whole number");
  }

  const rot = card?.rotating;
  if (rot != null) {
    if (!isPositive(rot.rate)) bad("rotating.rate must be a positive number");
    if (rot.capPerQuarter != null && !isCents(rot.capPerQuarter)) {
      bad("rotating.capPerQuarter must be whole cents");
    }
    if (!Array.isArray(rot.quarters) || rot.quarters.length !== 4) {
      bad("rotating.quarters must list 4 quarters");
    } else {
      rot.quarters.flat().forEach((cat) => knownCategory(cat, "rotating"));
    }
  }

  return errors;
}

export function validateDeck(cards, categories = null) {
  const errors = cards.flatMap((card) => validateCard(card, categories));
  const seen = new Set();
  for (const card of cards) {
    if (seen.has(card.id)) errors.push(`duplicate card id "${card.id}"`);
    seen.add(card.id);
  }
  return errors;
}
