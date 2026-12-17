import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyPurchase,
  cardValue,
  createLedger,
  endMonth,
  quote,
  validateCard,
  validateDeck,
  welcomeProgress,
} from "../src/game/rules.js";
import { diner, flat2, purchases, rotator, wallet } from "./fixtures.js";

const [p1, p2, p3, , p5, p6] = purchases;

// Pay a list of purchases with one card, closing months as they pass.
function pay(card, list) {
  let ledger = createLedger(card);
  let month = 0;
  for (const p of list) {
    for (; month < p.month; month++) ledger = endMonth(card, ledger, month).ledger;
    ledger = applyPurchase(card, ledger, p).ledger;
  }
  return ledger;
}

test("dining bonus and monthly credit", () => {
  // $40 dining on Diner: 40 x 4 = 160 pts x 1.25¢ = 200¢, plus the $10 credit.
  const q = quote(diner, createLedger(diner), p1);
  assert.equal(q.points, 160);
  assert.equal(q.pointsValue, 200);
  assert.equal(q.creditCents, 1000);
  assert.equal(q.value, 1200);

  // Same purchase on the flat card: 40 x 2 = 80 pts = 80¢.
  assert.equal(quote(flat2, createLedger(flat2), p1).value, 80);
});

test("annual cap splits a purchase between bonus and base rate", () => {
  // After $450 of groceries at 4x, only $50 of the $500 cap is left:
  // $50 x 4 = 200 pts, $50 x 1 = 50 pts -> 250 pts = 312.5¢.
  const ledger = pay(diner, [p2]);
  const q = quote(diner, ledger, p3);
  assert.deepEqual(
    q.segments.map((s) => [s.cents, s.rate]),
    [[5000, 4], [5000, 1]]
  );
  assert.equal(q.points, 250);
  assert.equal(q.value, 312.5);
});

test("rotating 5% applies only in its quarter, up to the quarterly cap", () => {
  const ledger = createLedger(rotator);
  // Q1 (months 0-2) is gas and groceries: $80 x 5 = 400 pts.
  assert.equal(quote(rotator, ledger, { ...p3, usdCents: 8000 }).points, 400);
  // Dining in Q1 earns the base 1x: $40 -> 40 pts.
  assert.equal(quote(rotator, ledger, p1).points, 40);
  // Q4 electronics, $2,000: $1,500 x 5 + $500 x 1 = 8,000 pts.
  const q = quote(rotator, ledger, { month: 9, category: "electronics", usdCents: 200000, currency: "USD" });
  assert.equal(q.points, 8000);
});

test("foreign transaction fee is 3% of the USD amount", () => {
  // ¥3,000 = $20.00. Flat card: 40 pts - 60¢ fee = -20¢.
  const q = quote(flat2, createLedger(flat2), p5);
  assert.equal(q.fxFee, 60);
  assert.equal(q.value, -20);
  // Diner has no foreign fee.
  assert.equal(quote(diner, createLedger(diner), p5).fxFee, 0);
});

test("credits are used once per period and unused ones are wasted", () => {
  let ledger = pay(diner, [p1]);
  assert.equal(ledger.credits[0], 0);
  // Second dinner the same month gets no credit.
  assert.equal(quote(diner, ledger, { ...p1, id: "again" }).creditCents, 0);

  let result = endMonth(diner, ledger, 0);
  assert.deepEqual(result.expired, []); // nothing left to tear off
  ledger = result.ledger;
  assert.equal(ledger.credits[0], 1000); // refilled for month 2

  result = endMonth(diner, ledger, 1); // month 2 with no dining
  assert.deepEqual(result.expired, [{ index: 0, label: "$10 monthly dining", cents: 1000 }]);
  assert.equal(result.ledger.creditsWasted, 1000);

  // After the last month, nothing refills.
  assert.equal(endMonth(diner, result.ledger, 11).ledger.credits[0], 0);
});

test("credit can't exceed the purchase", () => {
  const q = quote(diner, createLedger(diner), { ...p1, usdCents: 650 });
  assert.equal(q.creditCents, 650);
});

test("welcome bonus pays out on the purchase that crosses the target, inside the window", () => {
  // $40 + $450 + $100 + $20 = $610 so far; the $420 in month 3 crosses $1,000.
  const ledger = pay(diner, [p1, p2, p3, p5]);
  assert.equal(ledger.welcomeSpend, 61000);
  assert.deepEqual(welcomeProgress(diner, ledger, 2), {
    spend: 61000, target: 100000, points: 30000, monthsLeft: 1, earned: false, missed: false,
  });

  const { ledger: after, receipt } = applyPurchase(diner, ledger, p6);
  assert.equal(receipt.welcomePoints, 30000);
  assert.equal(receipt.value, 525); // welcome is not part of the purchase's value
  assert.equal(after.welcomeEarned, true);

  // The same purchase one month later is too late.
  const late = applyPurchase(diner, ledger, { ...p6, month: 3 });
  assert.equal(late.receipt.welcomePoints, 0);
  assert.equal(welcomeProgress(diner, late.ledger, 3).missed, true);
});

test("card value adds rewards, welcome and credits, minus fees", () => {
  const ledger = pay(diner, [p1, p2, p3, p5, p6]);
  // Points: 160 + 1800 + 250 + 80 + 420 = 2,710 x 1.25 = 3,387.5 -> 3,388¢
  // Welcome: 30,000 x 1.25 = 37,500¢. Credits: p1 and p5 = 2,000¢.
  assert.deepEqual(cardValue(diner, ledger), {
    rewards: 3388,
    welcome: 37500,
    creditsUsed: 2000,
    creditsWasted: 0,
    fxFees: 0,
    annualFee: 25000,
    gross: 42888,
    net: 17888,
  });
});

test("ledgers are never mutated", () => {
  const ledger = createLedger(diner);
  const snapshot = structuredClone(ledger);
  applyPurchase(diner, ledger, p2);
  endMonth(diner, ledger, 0);
  assert.deepEqual(ledger, snapshot);
});

test("validateCard accepts the fixtures and explains mistakes", () => {
  const categories = ["dining", "groceries", "gas", "shopping", "electronics"];
  assert.deepEqual(validateDeck(wallet, categories), []);

  const broken = {
    ...diner,
    annualFee: 250, // fine as cents, but...
    pointValue: 0,
    caps: { gas: 1000 },
    credits: [{ label: "x", amount: 10.5, period: "weekly" }],
    multipliers: { dinning: 4 },
  };
  const errors = validateCard(broken, categories);
  assert.ok(errors.some((e) => e.includes("pointValue")));
  assert.ok(errors.some((e) => e.includes('unknown category "dinning"')));
  assert.ok(errors.some((e) => e.includes("cap for gas has no matching multiplier")));
  assert.ok(errors.some((e) => e.includes("period must be one of")));
  assert.ok(errors.some((e) => e.includes("amount must be whole cents")));

  assert.ok(validateDeck([flat2, flat2]).some((e) => e.includes("duplicate")));
});

test("semiannual credits refill after June and December only", () => {
  const card = {
    ...flat2,
    id: "half",
    credits: [{ label: "$50 semiannual dining credit", amount: 5000, period: "semiannual", category: "dining" }],
  };
  let ledger = applyPurchase(card, createLedger(card), { ...p1, usdCents: 2000 }).ledger;
  assert.equal(ledger.credits[0], 3000);
  for (let m = 0; m < 5; m++) ledger = endMonth(card, ledger, m).ledger;
  assert.equal(ledger.credits[0], 3000, "still the same half-year through May");
  const june = endMonth(card, ledger, 5);
  assert.deepEqual(june.expired.map((e) => e.cents), [3000]);
  assert.equal(june.ledger.credits[0], 5000);
  assert.equal(june.ledger.creditsWasted, 3000);
});

test("a card can set its own foreign fee rate", () => {
  const card = { ...flat2, id: "fx27", foreignFeeRate: 0.027 };
  assert.equal(quote(card, createLedger(card), p5).fxFee, 54); // 2.7% of $20
  assert.deepEqual(validateCard(card), []);
  assert.match(validateCard({ ...card, foreignFeeRate: 3 }).join(), /foreignFeeRate/);
});

test("every ready-made wallet uses real cards and fits the fee budget", async () => {
  const { PRESETS, FEE_BUDGET, MIN_CARDS, MAX_CARDS, totalFees } = await import("../src/game/draft.js");
  const { readFileSync } = await import("node:fs");
  const deck = JSON.parse(readFileSync(new URL("../public/data/cards.json", import.meta.url)));
  for (const preset of PRESETS) {
    const cards = preset.cardIds.map((id) => deck.find((c) => c.id === id));
    assert.ok(cards.every(Boolean), `${preset.id} names a card that isn't in the deck`);
    assert.ok(cards.length >= MIN_CARDS && cards.length <= MAX_CARDS, `${preset.id} has ${cards.length} cards`);
    assert.ok(totalFees(cards) <= FEE_BUDGET, `${preset.id} is over the fee budget`);
  }
});
