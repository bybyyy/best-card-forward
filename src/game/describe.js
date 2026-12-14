// Plain-English descriptions of a card's terms, for the draft screen and
// the card backs. Pure: takes the card and categories.json.
import { FX_FEE_RATE, formatUSD } from "./money.js";

const QUARTER_NAMES = ["Jan–Mar", "Apr–Jun", "Jul–Sep", "Oct–Dec"];

function label(config, category) {
  return config.categories[category]?.label.toLowerCase() ?? category;
}

function listOf(config, categories) {
  const names = categories.map((c) => label(config, c));
  return names.length <= 1 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}

// "4x" for points cards, "4%" for cash back.
function rate(card, multiplier) {
  return card.currency === "cash back" ? `${multiplier}%` : `${multiplier}x`;
}

// How one card would pay for one purchase, in words, for the hand: the
// rate it earns, what that is as a percentage back, and any credit or
// foreign fee. `q` is rules.quote(card, ledger, purchase).
//   { rate: "3x on dining", back: "4.5% back", extras: ["uses $10 dining credit"] }
export function purchaseRate(card, q, purchase, config) {
  const top = q.segments[0];
  const what = label(config, purchase.category);
  let rateText;
  if (top.kind === "rotating") rateText = `${rate(card, top.rate)} on ${what} this quarter`;
  else if (top.kind === "category") rateText = `${rate(card, top.rate)} on ${what}`;
  else if (card.multipliers?.[purchase.category] > top.rate) rateText = `${rate(card, top.rate)}: ${what} bonus used up`;
  else rateText = `${rate(card, top.rate)}, no bonus on ${what}`;

  const pct = +(top.rate * (card.pointValue ?? 1)).toFixed(2);
  const back = card.currency === "cash back" ? null : `${pct}% back`;
  const extras = [
    ...q.credits.map((c) => `uses ${formatUSD(c.cents)} of credit`),
    ...(q.fxFee > 0 ? [`${+((card.foreignFeeRate ?? FX_FEE_RATE) * 100).toFixed(1)}% foreign fee`] : []),
  ];
  return { rate: rateText, back, extras };
}

export function pointValueText(card) {
  return card.currency === "cash back" ? "Cash back" : `${card.currency}, worth ${card.pointValue}¢ each`;
}

export function earningLines(card, config) {
  const lines = [];
  const byRate = new Map();
  for (const [category, m] of Object.entries(card.multipliers ?? {})) {
    if (!byRate.has(m)) byRate.set(m, []);
    byRate.get(m).push(category);
  }
  for (const [m, categories] of [...byRate].sort((a, b) => b[0] - a[0])) {
    const caps = categories
      .filter((c) => card.caps?.[c] != null)
      .map((c) => ` (${label(config, c)} up to ${formatUSD(card.caps[c])} a year)`)
      .join("");
    lines.push(`${rate(card, m)} on ${listOf(config, categories)}${caps}`);
  }
  if (card.rotating) {
    const r = card.rotating;
    const cap = r.capPerQuarter != null ? `, up to ${formatUSD(r.capPerQuarter)} a quarter` : "";
    lines.push(`${rate(card, r.rate)} on categories that rotate each quarter${cap}:`);
    r.quarters.forEach((cats, q) => lines.push(`  ${QUARTER_NAMES[q]}: ${listOf(config, cats)}`));
  }
  lines.push(`${rate(card, card.baseRate)} on everything${lines.length > 0 ? " else" : ""}`);
  return lines;
}

// The back of the card, for a glance in the hand: its bonus rates (best
// first, at most `maxBonus` lines, caps left off), its base rate and its fee.
export function backLines(card, config, maxBonus = 2) {
  const lines = earningLines(card, config).filter((l) => !l.startsWith("  "));
  const base = lines.pop(); // "1x on everything else"
  // Short forms so they fit a card: "4x dining and groceries", "1x everything else".
  const short = (l) =>
    l
      .replace(/ \(.*\)$/, "")
      .replace(/ on categories that rotate each quarter.*$/, " rotating categories")
      .replace(/^(\S+) on /, "$1 ");
  const bonus = lines
    .map(short)
    .sort((a, b) => parseFloat(b) - parseFloat(a)) // "5% rotating…" before "3% dining…"
    .slice(0, maxBonus);
  const fee = card.annualFee > 0 ? `${formatUSD(card.annualFee)} fee${card.monthShare ? " this month" : " a year"}` : "No annual fee";
  return { rates: [...bonus, short(base)], fee };
}

export function creditLines(card) {
  return (card.credits ?? []).map((c) => c.label);
}

function rewardText(card, points) {
  const value = formatUSD(points * card.pointValue);
  return card.currency === "cash back" ? value : `${points.toLocaleString("en-US")} ${card.currency} (${value})`;
}

// Welcome offers are the issuer's real ones scaled down to the game's
// spending; `real` keeps the original for the card's terms.
export function welcomeLine(card) {
  const w = card.welcome;
  if (!w) return null;
  return `Spend ${formatUSD(w.spend)} in your first ${w.months} months: ${rewardText(card, w.points)}`;
}

export function realWelcomeLine(card) {
  const r = card.welcome?.real;
  if (!r) return null;
  return `Real offer: ${rewardText(card, r.points)} after ${formatUSD(r.spend)} in ${card.welcome.months} months`;
}

export function feeLines(card) {
  return [
    card.monthShare && card.annualFee > 0
      ? `${formatUSD(card.annualFee)} fee this month (${formatUSD(card.fullAnnualFee)} a year ÷ 12)`
      : card.annualFee > 0
        ? `${formatUSD(card.annualFee)} annual fee`
        : "No annual fee",
    card.foreignFee
      ? `${+((card.foreignFeeRate ?? FX_FEE_RATE) * 100).toFixed(1)}% foreign transaction fee`
      : "No foreign transaction fee",
  ];
}
