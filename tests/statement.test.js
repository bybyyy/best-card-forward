// The worked example: ten purchases across a year with three cards.
// Every expected number below is worked out by hand in the comments, so it
// can be checked against a spreadsheet.

import { test } from "node:test";
import assert from "node:assert/strict";
import { applyPurchase, createLedger } from "../src/game/rules.js";
import { buildStatement, monthMisses, verdictFor, baselineCents } from "../src/game/hindsight.js";
import { cardValue } from "../src/game/rules.js";
import { flat2, history, purchases, rotator, wallet } from "./fixtures.js";

const statement = buildStatement(wallet, history);
const byId = Object.fromEntries(statement.cards.map((c) => [c.card.id, c]));

test("Diner: the welcome bonus wins this year, but it isn't worth its fee next year", () => {
  // Purchases p1 p2 p3 p5 p6, spend $1,030.
  // Points 160 + 1800 + 250 + 80 + 420 = 2,710 -> 3,388¢; welcome 37,500¢.
  // Credit used in months 1 and 2 (2,000¢); unused in months 3-12 (10 x 1,000¢).
  // Net = 3,388 + 37,500 + 2,000 - 25,000 = 17,888¢.
  const { value, baseline, verdict } = byId.diner;
  assert.equal(value.creditsUsed, 2000);
  assert.equal(value.creditsWasted, 10000);
  assert.equal(value.net, 17888);
  assert.equal(baseline, 1545); // 1.5% of $1,030
  // Without the one-time welcome bonus: 3,388 + 2,000 = 5,388¢ before the
  // fee (beats 1,545¢) but -19,612¢ after it -> worth it only without the fee.
  assert.equal(verdict, "DOWNGRADE");
});

test("Rotator: 5% when the quarter matches, 1x otherwise", () => {
  // p4 400 + p7 150 + p9 1,200 (Q2, electronics not bonused) + p10 8,000 = 9,750¢.
  const { value, baseline, verdict } = byId.rotator;
  assert.equal(value.net, 9750);
  assert.equal(baseline, 4965); // 1.5% of $3,310
  assert.equal(verdict, "KEEP");
});

test("Flat 2%: one gas purchase", () => {
  assert.equal(byId.flat2.value.net, 100);
  assert.equal(byId.flat2.verdict, "KEEP");
});

test("totals", () => {
  assert.equal(statement.totals.net, 17888 + 9750 + 100);
  assert.equal(statement.totals.annualFees, 25000);
  assert.equal(statement.totals.spend, 439000);
  assert.equal(statement.baseline, 6585);
});

test("worst misses, judged at the moment of each purchase", () => {
  // p9  $1,200 electronics on Rotator (1x = 1,200¢); Flat would give 2,400¢.  -1,200
  // p7  $30 dining on Rotator (5x = 150¢); Diner gives 150¢ + the $10 credit. -1,000
  // p6  $420 shopping on Diner (525¢); Flat gives 840¢.                          -315
  // p3  $100 groceries on Diner (312.5¢); Rotator's 5% gives 500¢.             -187.5
  assert.deepEqual(
    statement.worstMisses.map((m) => [m.purchase.id, m.chosenId, m.bestId, m.lost]),
    [
      ["p9", "rotator", "flat2", 1200],
      ["p7", "rotator", "diner", 1000],
      ["p6", "diner", "flat2", 315],
      ["p3", "diner", "rotator", 187.5],
    ]
  );
  assert.deepEqual(statement.hindsight, { missed: 2703, net: 27738 + 2703 });
});

test("verdicts: DOWNGRADE and CANCEL", () => {
  const card = {
    id: "fee95", name: "Fee 95", annualFee: 9500, pointValue: 1, baseRate: 1,
    multipliers: { dining: 3 }, credits: [], foreignFee: false,
  };
  const spendOn = (category, dollars) => {
    const { ledger } = applyPurchase(card, createLedger(card), {
      id: "x", month: 0, category, usdCents: dollars * 100, currency: "USD",
    });
    return verdictFor(cardValue(card, ledger), baselineCents(ledger.spend));
  };
  // $10,000 dining: 30,000 - 9,500 = 20,500 >= 15,000 baseline.
  assert.equal(spendOn("dining", 10000), "KEEP");
  // $2,000 dining: 6,000 before the fee beats 3,000, but not after it.
  assert.equal(spendOn("dining", 2000), "DOWNGRADE");
  // $1,000 on base 1x: 1,000 < 1,500 even before the fee.
  assert.equal(spendOn("shopping", 1000), "CANCEL");
});

test("purchases out of month order are rejected", () => {
  const [a, b] = history;
  assert.throws(
    () => buildStatement(wallet, [{ ...b, purchase: { ...b.purchase, month: 5 } }, a]),
    /out of month order/
  );
});

test("month misses match the statement's misses, month by month", () => {
  const all = buildStatement(wallet, history, { missCount: Infinity }).worstMisses;
  for (let month = 0; month < 12; month++) {
    const paidSoFar = history.filter((h) => h.purchase.month <= month);
    const { misses } = monthMisses(wallet, paidSoFar, month);
    assert.deepEqual(
      misses.map((m) => [m.purchase.id, m.bestId, m.lost]),
      all.filter((m) => m.purchase.month === month).map((m) => [m.purchase.id, m.bestId, m.lost])
    );
  }
  // April (month 3): only p7, where Diner's $10 credit was worth $10 more.
  assert.deepEqual(monthMisses(wallet, history.slice(0, 8), 3).missed, 1000);
});

test("unused cards: CANCEL with a fee, KEEP (leave it in the drawer) without", () => {
  const feeCard = {
    id: "unusedFee", name: "Unused Fee", annualFee: 9500, pointValue: 1, baseRate: 1,
    multipliers: {}, credits: [], foreignFee: false,
  };
  const noFeeCard = {
    id: "unusedFree", name: "Unused Free", annualFee: 0, pointValue: 1, baseRate: 1,
    multipliers: {}, credits: [], foreignFee: false,
  };
  // Only Flat 2% is ever used, and it's the best card every time.
  const onlyFlat = purchases.map((purchase) => ({ purchase, cardId: "flat2" }));
  const result = buildStatement([flat2, feeCard, noFeeCard], onlyFlat);
  const cards = Object.fromEntries(result.cards.map((c) => [c.card.id, c]));

  // $0 spent against a $0 baseline used to read as "beat the 1.5% card":
  // DOWNGRADE for the fee card, KEEP for the free one.
  assert.equal(cards.unusedFee.used, false);
  assert.equal(cards.unusedFee.verdict, "CANCEL");
  assert.equal(cards.unusedFree.used, false);
  assert.equal(cards.unusedFree.verdict, "KEEP");
  assert.equal(cards.unusedFree.missedOn, 0);
  assert.equal(cards.flat2.used, true);
});

test("an unused card that would have done better counts its misses", () => {
  // Pay everything with Flat 2%, and Rotator's 5% quarters go to waste.
  const onlyFlat = purchases.map((purchase) => ({ purchase, cardId: "flat2" }));
  const result = buildStatement([flat2, rotator], onlyFlat, { missCount: Infinity });
  const rot = result.cards.find((c) => c.card.id === "rotator");
  assert.equal(rot.used, false);
  assert.equal(rot.verdict, "KEEP");
  assert.equal(rot.missedOn, result.worstMisses.filter((m) => m.bestId === "rotator").length);
  assert.ok(rot.missedOn > 0);
});

test("a rounding difference between two equal rates isn't a miss", () => {
  // 1x at 1.5¢ and 1.5x at 1¢ are both 1.5% back. On $86.75 the first
  // rounds to 87 points = 130.5¢, the second to 130 points = 130¢.
  const sapphire = {
    id: "sapphire", name: "Points 1.5¢", annualFee: 0, pointValue: 1.5, baseRate: 1,
    multipliers: {}, credits: [], foreignFee: false,
  };
  const unlimited = {
    id: "unlimited", name: "Flat 1.5%", annualFee: 0, pointValue: 1, baseRate: 1.5,
    multipliers: {}, credits: [], foreignFee: false,
  };
  const purchase = { id: "r1", month: 0, category: "shopping", usdCents: 8675, currency: "USD" };
  const result = buildStatement([sapphire, unlimited], [{ purchase, cardId: "unlimited" }], { months: 1 });
  assert.deepEqual(result.worstMisses, []);
  assert.equal(result.hindsight.missed, 0);

  // A real gap of a cent still counts: 2% vs 1.5% on $2 is 4¢ vs 3¢.
  const flat = { ...unlimited, id: "flat", baseRate: 2 };
  const small = { id: "r2", month: 0, category: "shopping", usdCents: 200, currency: "USD" };
  const missed = buildStatement([unlimited, flat], [{ purchase: small, cardId: "unlimited" }], { months: 1 });
  assert.deepEqual(missed.worstMisses.map((m) => [m.bestId, m.lost]), [["flat", 1]]);
});
