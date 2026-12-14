// Wallet drafting rules and the ready-made wallets.
import { formatUSD } from "./money.js";

export const FEE_BUDGET = 100000; // $1,000 of annual fees
export const MIN_CARDS = 3;
export const MAX_CARDS = 5;

export const PRESETS = [
  {
    id: "student",
    name: "The Student",
    blurb: "No fees at all. Small rewards, nothing to lose.",
    cardIds: ["discover-it-student-chrome", "capital-one-savor", "chase-freedom-flex"],
  },
  {
    id: "foodie",
    name: "The Foodie",
    blurb: "The Amex Gold and a grocery card. The food credits are the catch.",
    cardIds: ["amex-gold", "amex-blue-cash-preferred", "chase-freedom-unlimited", "capital-one-quicksilver"],
  },
  {
    id: "road-warrior",
    name: "The Road Warrior",
    blurb: "The $795 Sapphire Reserve, plus cheap cards to cover home.",
    cardIds: ["chase-sapphire-reserve", "capital-one-quicksilver", "wells-fargo-autograph", "amex-blue-cash-preferred"],
  },
];

export function totalFees(cards) {
  return cards.reduce((sum, c) => sum + c.annualFee, 0);
}

// Why a pick can't be added right now, or null if it can.
export function pickBlocker(picked, card) {
  if (picked.length >= MAX_CARDS) return `A wallet holds at most ${MAX_CARDS} cards.`;
  if (totalFees(picked) + card.annualFee > FEE_BUDGET) return `That would go over the ${formatUSD(FEE_BUDGET)} fee budget.`;
  return null;
}

export function canStart(picked) {
  return picked.length >= MIN_CARDS && picked.length <= MAX_CARDS && totalFees(picked) <= FEE_BUDGET;
}
