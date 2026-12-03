// Three made-up test cards that exercise every rule. They are NOT the game's
// deck (that lives in public/data/cards.json); they exist so the numbers
// in the tests can be worked out by hand.

export const flat2 = {
  id: "flat2",
  name: "Test Flat 2%",
  annualFee: 0,
  pointValue: 1,
  baseRate: 2,
  multipliers: {},
  credits: [],
  foreignFee: true,
};

export const diner = {
  id: "diner",
  name: "Test Diner",
  annualFee: 25000, // $250
  pointValue: 1.25,
  baseRate: 1,
  multipliers: { dining: 4, groceries: 4 },
  caps: { groceries: 50000 }, // 4x on the first $500 of groceries
  credits: [{ label: "$10 monthly dining", amount: 1000, period: "monthly", category: "dining" }],
  welcome: { spend: 100000, months: 3, points: 30000 }, // $1,000 in 3 months
  foreignFee: false,
};

export const rotator = {
  id: "rotator",
  name: "Test Rotator",
  annualFee: 0,
  pointValue: 1,
  baseRate: 1,
  multipliers: {},
  rotating: {
    rate: 5,
    capPerQuarter: 150000, // $1,500 a quarter
    quarters: [["gas", "groceries"], ["dining"], ["shopping"], ["electronics"]],
  },
  credits: [],
  foreignFee: true,
};

export const wallet = [flat2, diner, rotator];

// The worked example in tests/statement.test.js. Amounts in cents.
// p5 is ¥3,000 in Tokyo at 150 yen per dollar = $20.00.
export const purchases = [
  { id: "p1", month: 0, category: "dining", usdCents: 4000, currency: "USD" },
  { id: "p2", month: 0, category: "groceries", usdCents: 45000, currency: "USD" },
  { id: "p3", month: 0, category: "groceries", usdCents: 10000, currency: "USD" },
  { id: "p4", month: 0, category: "groceries", usdCents: 8000, currency: "USD" },
  { id: "p5", month: 1, category: "dining", usdCents: 2000, currency: "JPY", local: 3000 },
  { id: "p6", month: 2, category: "shopping", usdCents: 42000, currency: "USD" },
  { id: "p7", month: 3, category: "dining", usdCents: 3000, currency: "USD" },
  { id: "p8", month: 3, category: "gas", usdCents: 5000, currency: "USD" },
  { id: "p9", month: 4, category: "electronics", usdCents: 120000, currency: "USD" },
  { id: "p10", month: 9, category: "electronics", usdCents: 200000, currency: "USD" },
];

// Which card the "player" used for each purchase above.
export const choices = [
  "diner", "diner", "diner", "rotator", "diner",
  "diner", "rotator", "flat2", "rotator", "rotator",
];

export const history = purchases.map((purchase, i) => ({ purchase, cardId: choices[i] }));
