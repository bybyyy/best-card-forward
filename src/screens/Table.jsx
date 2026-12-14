// The counter: this month's city, the purchase ticket, the terminal with
// its receipt, and your hand. Pay by dragging a card onto the terminal, by
// tapping a card and pressing Pay, or with keys 1-5 and Enter.
import { useEffect, useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import CreditCard from "../components/CreditCard.jsx";
import Hand from "../components/Hand.jsx";
import Postcard from "../components/Postcard.jsx";
import PurchaseTicket from "../components/PurchaseTicket.jsx";
import Terminal from "../components/Terminal.jsx";
import { formatUSD } from "../game/money.js";
import { cardValue } from "../game/rules.js";
import { useSettings } from "../settings.jsx";
import { play } from "../sound.js";
import "./Table.css";

export default function Table({ state, dispatch, data }) {
  const { config } = data;
  const { wallet, ledgers, deal, index, month, lastPayment, history } = state;
  const entry = state.itinerary[month];
  const purchase = deal?.purchases[index];
  const [selectedId, setSelectedId] = useState(null);
  const [draggingId, setDraggingId] = useState(null);
  const [justPaid, setJustPaid] = useState(false);
  const { sound } = useSettings();
  const byId = (id) => wallet.find((c) => c.id === id);

  // A fresh choice for every purchase.
  useEffect(() => setSelectedId(null), [purchase?.id]);

  // A click anywhere but the hand, the terminal (its Pay key needs the
  // choice) or a pop-up puts the picked card back.
  useEffect(() => {
    if (!selectedId) return;
    function onPointerDown(e) {
      if (e.target.closest?.(".hand-card, .terminal-area, dialog, .top-bar")) return;
      setSelectedId(null);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [selectedId]);

  function pay(cardId = selectedId) {
    if (!cardId || !purchase) return;
    setJustPaid(true);
    play("approved", { enabled: sound });
    dispatch({ type: "PAY", cardId });
  }

  // Mouse: drag after moving a few pixels, so a plain click still picks.
  // Touch: press and hold briefly, so the hand can still be swiped.
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 160, tolerance: 8 } })
  );

  useEffect(() => {
    function onKey(e) {
      if (e.target.closest?.("input, select, textarea, summary") || e.metaKey || e.ctrlKey || e.altKey) return;
      const n = Number(e.key);
      if (n >= 1 && n <= wallet.length) {
        setSelectedId(wallet[n - 1].id);
        e.preventDefault();
      } else if (e.key === "Escape" && selectedId) {
        setSelectedId(null); // Esc puts the picked card back too
      } else if (e.key === "Enter") {
        // Enter on a card in the hand (focused by clicking or tabbing to it)
        // pays with that card; on other buttons it does what they do.
        const handCard = e.target.closest?.("[data-card-id]")?.dataset.cardId;
        if (handCard) {
          setSelectedId(handCard);
          pay(handCard);
          e.preventDefault(); // instead of the button's own click
        } else if (selectedId && e.target.tagName !== "BUTTON") {
          pay();
          e.preventDefault();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const totals = wallet
    .map((c) => cardValue(c, ledgers[c.id]))
    .reduce(
      (t, v) => ({
        earned: t.earned + v.rewards + v.welcome + v.creditsUsed,
        costs: t.costs + v.annualFee + v.fxFees,
        net: t.net + v.net,
      }),
      { earned: 0, costs: 0, net: 0 }
    );

  const announcements = {
    onDragStart: ({ active }) => `Picked up ${byId(active.id).name}. Drop it on the terminal to pay.`,
    onDragOver: ({ active, over }) =>
      over ? `${byId(active.id).name} is over the terminal. Release to pay.` : `${byId(active.id).name} is off the terminal.`,
    onDragEnd: ({ active, over }) =>
      over ? `Paid with ${byId(active.id).name}.` : `${byId(active.id).name} put back in your hand.`,
    onDragCancel: ({ active }) => `${byId(active.id).name} put back in your hand.`,
  };

  return (
    <DndContext
      sensors={sensors}
      accessibility={{ announcements }}
      onDragStart={({ active }) => {
        setDraggingId(active.id);
        setSelectedId(active.id);
      }}
      onDragCancel={() => setDraggingId(null)}
      onDragEnd={({ active, over }) => {
        setDraggingId(null);
        if (over?.id === "terminal") pay(active.id);
      }}
    >
      <main className="screen wide counter">
        <h1 className="visually-hidden" tabIndex={-1}>
          {entry.city.name}, purchase {index + 1}
        </h1>
        <header className="counter-head">
          <Postcard entry={entry} rate={deal?.rate} ratesDate={deal?.ratesDate} ratesLive={deal?.ratesLive} source={deal?.source} compact />
          <dl className="ytd mono">
            <div>
              <dt>Earned</dt>
              <dd>{formatUSD(totals.earned)}</dd>
            </div>
            <div>
              <dt>Fees</dt>
              <dd>−{formatUSD(totals.costs)}</dd>
            </div>
            <div className="ytd-net" data-sign={totals.net >= 0 ? "plus" : "minus"}>
              <dt>Net so far</dt>
              <dd>{formatUSD(totals.net)}</dd>
            </div>
          </dl>
        </header>

        {/* Ticket and hand on the left, terminal on the right, so a long
            receipt never pushes the cards off screen. */}
        <div className="counter-top">
          <PurchaseTicket purchase={purchase} index={index} count={deal?.purchases.length ?? 6} config={config} />
          <Hand wallet={wallet} ledgers={ledgers} month={month} config={config} purchase={purchase} selectedId={selectedId} onSelect={setSelectedId} />
          <Terminal
            purchase={purchase}
            selectedCard={selectedId && byId(selectedId)}
            onPay={() => pay()}
            lastPayment={lastPayment}
            lastCard={lastPayment && byId(lastPayment.cardId)}
            monthPayments={history.filter((h) => h.purchase.month === month)}
            wallet={wallet}
            justPaid={justPaid}
          />
        </div>
      </main>

      <DragOverlay dropAnimation={null}>
        {draggingId ? <CreditCard card={byId(draggingId)} className="cc-lifted" /> : null}
      </DragOverlay>
    </DndContext>
  );
}
