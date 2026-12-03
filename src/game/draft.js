// Wallet drafting rules and the ready-made wallets.

export const FEE_BUDGET = 60000; // $600 of annual fees
export const MIN_CARDS = 3;
export const MAX_CARDS = 5;

export const PRESETS = [
  {
    id: "student",
    name: "The Student",
    blurb: "No fees at all. Small rewards, nothing to lose.",
    cardIds: ["tamarind-campus", "northvale-encore", "corvane-quarterly"],
  },
  {
    id: "foodie",
    name: "The Foodie",
    blurb: "A metal dining card and a grocery card. The credits are the catch.",
    cardIds: ["pellham-tableside", "northvale-pantry", "pellham-ledger", "halvorsen-passport"],
  },
  {
    id: "road-warrior",
    name: "The Road Warrior",
    blurb: "The $550 travel card, plus cheap cards to cover home.",
    cardIds: ["ashbury-meridian", "halvorsen-passport", "larkspur-commuter", "northvale-pantry"],
  },
];

export function totalFees(cards) {
  return cards.reduce((sum, c) => sum + c.annualFee, 0);
}

// Why a pick can't be added right now, or null if it can.
export function pickBlocker(picked, card) {
  if (picked.length >= MAX_CARDS) return `A wallet holds at most ${MAX_CARDS} cards.`;
  if (totalFees(picked) + card.annualFee > FEE_BUDGET) return "That would go over the $600 fee budget.";
  return null;
}

export function canStart(picked) {
  return picked.length >= MIN_CARDS && picked.length <= MAX_CARDS && totalFees(picked) <= FEE_BUDGET;
}
