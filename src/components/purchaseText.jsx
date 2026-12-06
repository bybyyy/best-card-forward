// How purchases and payments read, shared by the table, month end and statement.
import { formatLocal, formatUSD } from "../game/money.js";

export function PurchaseAmount({ purchase }) {
  if (purchase.currency === "USD") return formatUSD(purchase.usdCents);
  return (
    <>
      {formatLocal(purchase.local, purchase.currency)} <span className="usd">({formatUSD(purchase.usdCents)})</span>
    </>
  );
}

export function merchantName(purchase) {
  return purchase.nameEn ? `${purchase.merchant} (${purchase.nameEn})` : purchase.merchant;
}

// What the terminal prints for one payment.
export function receiptLines(card, receipt) {
  const lines = [];
  lines.push(
    card.currency === "cash back"
      ? `+${formatUSD(receipt.pointsValue)} cash back`
      : `+${receipt.points.toLocaleString("en-US")} pts (${formatUSD(receipt.pointsValue)})`
  );
  for (const c of receipt.credits) lines.push(`${c.label.replace(/^\$\d+ /, "")}: ${formatUSD(c.cents)}`);
  if (receipt.fxFee) lines.push(`Foreign fee: −${formatUSD(receipt.fxFee)}`);
  if (receipt.welcomePoints) lines.push(`Welcome bonus: +${formatUSD(receipt.welcomeValue)}`);
  return lines;
}
