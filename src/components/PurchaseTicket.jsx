// The order slip for the purchase being paid: perforated paper, dealt onto
// the counter one at a time.
import { storyText } from "../game/stories.js";
import CategoryIcon from "./CategoryIcon.jsx";
import { merchantName, PurchaseAmount } from "./purchaseText.jsx";
import "./PurchaseTicket.css";

export default function PurchaseTicket({ purchase, index, count, config }) {
  if (!purchase) {
    return (
      <section className="ticket paper" aria-live="polite" aria-busy="true">
        <p className="ticket-meta mono">Dealing this month…</p>
        <div className="ticket-skeleton" />
      </section>
    );
  }
  return (
    <section className="ticket paper" key={purchase.id} aria-live="polite" aria-label="Purchase to pay">
      <div className="ticket-top">
        <p className="ticket-meta mono">
          {index + 1} / {count}
        </p>
        <ol className="ticket-dots" aria-hidden="true">
          {Array.from({ length: count }, (_, i) => (
            <li key={i} data-state={i < index ? "done" : i === index ? "now" : undefined} />
          ))}
        </ol>
        <p className="ticket-cat mono">
          <CategoryIcon category={purchase.category} />
          {config.categories[purchase.category].label}
        </p>
      </div>
      <h2 className="ticket-merchant">{merchantName(purchase)}</h2>
      {purchase.story && <p className="ticket-story">{storyText(purchase)}</p>}
      <p className="ticket-amount mono">
        <PurchaseAmount purchase={purchase} />
      </p>
    </section>
  );
}
