// The city for a month, as a postcard: Wikipedia photo and intro, a stamp
// with the local currency, and a postmark with the month. Without a
// Wikipedia answer it's a type-only card with the city in a big stamp.
// `compact` is the little tag pinned above the counter.
import { useEffect, useState } from "react";
import { getCitySummary } from "../api/wiki.js";
import "./Postcard.css";

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const CURRENCY_SIGNS = { USD: "$", CAD: "C$", MXN: "Mex$", GBP: "£", EUR: "€", JPY: "¥", KRW: "₩" };

function firstSentences(text, n = 2) {
  const parts = text.split(/(?<=\.)\s+(?=[A-Z])/);
  return parts.slice(0, n).join(" ");
}

export default function Postcard({ entry, rate, ratesDate, ratesLive, source, compact = false }) {
  const { city, role, month } = entry;
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    if (compact) return undefined;
    let cancelled = false;
    setSummary(null);
    getCitySummary(city.wiki).then((s) => !cancelled && setSummary(s));
    return () => {
      cancelled = true;
    };
  }, [city.wiki, compact]);

  const where = city.country ? `${city.name}, ${city.country}` : city.name;
  const rateText =
    city.currency !== "USD" && rate
      ? `$1 = ${rate.toLocaleString("en-US", { maximumFractionDigits: 2 })} ${city.currency}${ratesLive === false ? ` (rates from ${ratesDate})` : ""}`
      : null;

  if (compact) {
    return (
      <div className="pc-tag paper">
        <span className="pc-stamp-mini mono" aria-hidden="true">
          {CURRENCY_SIGNS[city.currency] ?? city.currency}
        </span>
        <div>
          <p className="eyebrow pc-eyebrow">
            {MONTH_NAMES[month]} · {role === "trip" ? "trip" : "home"}
          </p>
          <p className="pc-tag-city">{where}</p>
          {rateText && <p className="pc-rate mono">{rateText}</p>}
        </div>
        {source && source !== "live" && <span className="pc-offline mono">offline deck</span>}
      </div>
    );
  }

  return (
    <article className="postcard paper" aria-label={`${MONTH_NAMES[month]}: ${city.name}`} data-photo={summary?.image ? true : undefined}>
      <div className="pc-picture">
        {summary?.image ? (
          <img src={summary.image} alt="" loading="lazy" decoding="async" />
        ) : (
          <span className="pc-bigname" aria-hidden="true">
            {city.name}
          </span>
        )}
      </div>
      <div className="pc-message">
        <span className="pc-stamp" aria-hidden="true">
          <span className="mono">{CURRENCY_SIGNS[city.currency] ?? city.currency}</span>
          <span className="pc-stamp-city">{city.name}</span>
        </span>
        <span className="pc-postmark mono" aria-hidden="true">
          {MONTH_NAMES[month].slice(0, 3)}
        </span>
        <p className="eyebrow pc-eyebrow">
          {MONTH_NAMES[month]} · {role === "trip" ? "trip" : "home"}
        </p>
        <h3 className="pc-city">{where}</h3>
        {summary?.extract && <p className="pc-text">{firstSentences(summary.extract)}</p>}
        {rateText && <p className="pc-rate mono">{rateText}</p>}
        {summary && (
          <p className="pc-credit small">
            <a href={summary.url} target="_blank" rel="noreferrer">
              Wikipedia
            </a>
          </p>
        )}
      </div>
    </article>
  );
}
