// Money helpers. Every USD amount in the game is an integer number of cents.
// Local (foreign) prices are plain numbers in the local currency's major
// unit (e.g. 1230 yen, 12.35 euros), rounded the way prices look there.

export const FX_FEE_RATE = 0.03;

// The smallest step a menu or shelf price moves in, per currency.
// Anything not listed rounds to the cent.
const PRICE_STEPS = {
  USD: 0.01,
  CAD: 0.05,
  EUR: 0.05,
  GBP: 0.05,
  MXN: 0.5,
  JPY: 10,
  KRW: 100,
};

export function priceStep(currency) {
  return PRICE_STEPS[currency] ?? 0.01;
}

function decimalsOf(step) {
  if (step >= 1) return 0;
  return String(step).split(".")[1].length;
}

// Round a local amount to that currency's price step (never below one step).
export function roundLocal(amount, currency) {
  const step = priceStep(currency);
  const rounded = Math.max(step, Math.round(amount / step) * step);
  return Number(rounded.toFixed(decimalsOf(step)));
}

export function dollarsToCents(dollars) {
  return Math.round(dollars * 100);
}

// rate = units of local currency per 1 USD (Frankfurter's `base=USD` rates).
export function localToUsdCents(localAmount, rate) {
  return Math.round((localAmount / rate) * 100);
}

export function foreignFeeCents(usdCents, rate = FX_FEE_RATE) {
  return Math.round(usdCents * (rate ?? FX_FEE_RATE));
}

const formatters = new Map();

function formatter(currency, whole = false) {
  const key = `${currency}|${whole}`;
  if (!formatters.has(key)) {
    formatters.set(
      key,
      new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
      })
    );
  }
  return formatters.get(key);
}

// 123456 -> "$1,234.56", 25000 -> "$250" (whole dollars drop the cents).
// Fractional cents are rounded for display only.
export function formatUSD(cents) {
  const rounded = Math.round(cents);
  return formatter("USD", rounded % 100 === 0).format(rounded / 100);
}

// formatLocal(1230, "JPY") -> "¥1,230"
export function formatLocal(amount, currency) {
  return formatter(currency).format(amount);
}
