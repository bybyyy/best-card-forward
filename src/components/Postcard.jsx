// The city for a month: Wikipedia photo and intro, local currency and rate.
// With no Wikipedia answer it's just the city name.
import { useEffect, useState } from "react";
import { getCitySummary } from "../api/wiki.js";

export const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export default function Postcard({ entry, rate, ratesDate, ratesLive, source, compact = false }) {
  const { city, role, month } = entry;
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setSummary(null);
    getCitySummary(city.wiki).then((s) => !cancelled && setSummary(s));
    return () => {
      cancelled = true;
    };
  }, [city.wiki]);

  const where = city.country ? `${city.name}, ${city.country}` : city.name;
  return (
    <section className={`postcard${compact ? " compact" : ""}`} aria-label={`${MONTH_NAMES[month]}: ${city.name}`}>
      {summary?.image && !compact && <img src={summary.image} alt="" />}
      <div>
        <p className="eyebrow">
          {MONTH_NAMES[month]} · {role === "home" ? "Home" : "Trip"}
        </p>
        <h2>{where}</h2>
        {summary && !compact && (
          <p className="muted">
            {summary.extract.split(". ").slice(0, 2).join(". ").replace(/\.?$/, ".")}{" "}
            <a href={summary.url} target="_blank" rel="noreferrer">
              Wikipedia
            </a>
          </p>
        )}
        {city.currency !== "USD" && rate && (
          <p className="muted">
            $1 = {rate.toLocaleString("en-US", { maximumFractionDigits: 2 })} {city.currency}
            {ratesLive === false && ` (rates from ${ratesDate})`}
          </p>
        )}
        {source && source !== "live" && <p className="tag">offline deck</p>}
      </div>
    </section>
  );
}
