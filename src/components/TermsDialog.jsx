// A card's full terms in a native modal <dialog>. The browser handles focus,
// Esc, the backdrop and returning focus to the button that opened it;
// closedby="any" adds click-outside, with a fallback where it's missing.
import { useEffect, useMemo, useRef } from "react";
import CardTerms from "./CardTerms.jsx";
import { formatUSD } from "../game/money.js";
import { lightDismissProps } from "./lightDismiss.js";
import "./PanelDialog.css";
import "./TermsDialog.css";

// card: the card to show, or null when closed. onClose runs after the
// dialog has closed, however it was closed.
export default function TermsDialog({ card, config, onClose }) {
  const ref = useRef(null);
  const dismiss = useMemo(() => lightDismissProps(ref), []);

  useEffect(() => {
    // Never leave an empty dialog open: no card means closed.
    const dialog = ref.current;
    if (card && !dialog.open) dialog.showModal();
    else if (!card && dialog.open) dialog.close();
  }, [card]);

  return (
    <dialog ref={ref} className="panel-dialog terms-dialog" aria-labelledby="terms-title" closedby="any" onClose={onClose} {...dismiss}>
      {card && (
        <div className="panel-dialog-inner">
          <p className="eyebrow">All terms</p>
          <h1 id="terms-title">{card.name}</h1>
          <p className="terms-dialog-fee mono">
            {card.annualFee ? `${formatUSD(card.annualFee)} / year` : "No annual fee"}
          </p>
          <CardTerms card={card} config={config} />
          <form method="dialog" className="panel-dialog-actions">
            <button type="submit" className="primary">
              Close
            </button>
          </form>
        </div>
      )}
    </dialog>
  );
}
