// Plain-English descriptions of a card's terms, for the draft screen and
// the card backs. Pure: takes the card and categories.json.
import { formatUSD } from "./money.js";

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
    lines.push(`${rate(card, r.rate)} on a rotating pair${cap}:`);
    r.quarters.forEach((cats, q) => lines.push(`  ${QUARTER_NAMES[q]}: ${listOf(config, cats)}`));
  }
  lines.push(`${rate(card, card.baseRate)} on everything${lines.length > 0 ? " else" : ""}`);
  return lines;
}

export function creditLines(card) {
  return (card.credits ?? []).map((c) => c.label);
}

export function welcomeLine(card) {
  const w = card.welcome;
  if (!w) return null;
  const value = formatUSD(w.points * card.pointValue);
  const reward = card.currency === "cash back" ? value : `${w.points.toLocaleString("en-US")} points (${value})`;
  return `Spend ${formatUSD(w.spend)} in your first ${w.months} months: ${reward}`;
}

export function feeLines(card) {
  return [
    card.annualFee > 0 ? `${formatUSD(card.annualFee)} annual fee` : "No annual fee",
    card.foreignFee ? "3% foreign transaction fee" : "No foreign transaction fee",
  ];
}
