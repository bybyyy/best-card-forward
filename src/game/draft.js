// Wallet drafting rules and the ready-made wallets.
import { formatUSD } from "./money.js";

export const FEE_BUDGET = 100000; // $1,000 of annual fees
export const MIN_CARDS = 2;
export const MAX_CARDS = 5;

// Ready-made wallets on the title screen. All fit the fee budget and hold
// MIN_CARDS to MAX_CARDS cards.
export const PRESETS = [
  {
    id: "student",
    name: "The Student",
    blurb: "No fees at all. Small rewards, nothing to lose.",
    cardIds: ["discover-it-student-chrome", "capital-one-savor", "chase-freedom-flex"],
  },
  {
    id: "no-fee",
    name: "No Annual Fee",
    blurb: "Four $0 cards that split the work: 2% on everything, 3% on food and fun, 3% on travel and gas, 5% that rotates.",
    cardIds: ["citi-double-cash", "capital-one-savor", "wells-fargo-autograph", "chase-freedom-flex"],
  },
  {
    id: "capital-one-duo",
    name: "The Capital One Duo",
    blurb: "Venture X's 2x on everything and its travel credit, with Savor's 3% on dining, groceries and entertainment.",
    cardIds: ["capital-one-venture-x", "capital-one-savor"],
  },
  {
    id: "chase-trifecta",
    name: "The Chase Trifecta",
    blurb: "Sapphire Reserve for travel and dining, Freedom Unlimited for everything else, Freedom Flex for the rotating 5%.",
    cardIds: ["chase-sapphire-reserve", "chase-freedom-unlimited", "chase-freedom-flex"],
  },
  {
    id: "poor-mans-trifecta",
    name: "The Poor Man's Trifecta",
    blurb: "The same trio with the $95 Sapphire Preferred in place of the Reserve: fewer credits, a much smaller fee.",
    cardIds: ["chase-sapphire-preferred", "chase-freedom-unlimited", "chase-freedom-flex"],
  },
  {
    id: "foodie",
    name: "The Foodie",
    blurb: "The Amex Gold and a grocery card. The food credits are the catch.",
    cardIds: ["amex-gold", "amex-blue-cash-preferred", "chase-freedom-unlimited", "capital-one-quicksilver"],
  },
  {
    id: "frequent-flyer",
    name: "The Frequent Flyer",
    blurb: "An airline card and a hotel card for the trips, and Venture X's 2x for everything at home.",
    cardIds: ["delta-skymiles-gold", "hilton-honors-surpass", "capital-one-venture-x"],
  },
  {
    id: "road-warrior",
    name: "The Road Warrior",
    blurb: "The $795 Sapphire Reserve, plus cheap cards to cover home.",
    cardIds: ["chase-sapphire-reserve", "capital-one-quicksilver", "wells-fargo-autograph", "amex-blue-cash-preferred"],
  },
  {
    id: "credit-chaser",
    name: "The Credit Chaser",
    blurb: "The $895 Platinum and its pile of credits, with two simple cards behind it. Use the credits or lose the year.",
    cardIds: ["amex-platinum", "amex-blue-cash-preferred", "citi-double-cash"],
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
