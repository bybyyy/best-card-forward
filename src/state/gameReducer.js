// The whole game's state in one reducer. Every rule lives in src/game;
// this file only decides what happens on each player action.
//
// Screens: title -> draft -> table <-> monthEnd -> statement
//
// Slow things (merchants, exchange rates) are loaded by App and handed in
// with DEAL, so the reducer stays synchronous and pure.

import { dealMonth, planYear, streamFor } from "../game/deal.js";
import { monthShare, QUICK_PURCHASES } from "../game/quick.js";
import { applyPurchase, createLedger, endMonth } from "../game/rules.js";

// The quick game (length "month", the default): one month at home that opens
// with a flight to another US city, with cards cut to a month's share.
// The full game (length "year"): 12 months, 8 at home and 4 trips.
function planGame(setup, cities) {
  if (setup.length === "year") {
    return planYear(setup.seed, setup.home, cities).map((m) => ({
      month: m.month,
      role: m.role,
      city: m.role === "home" ? setup.home : cities.find((c) => c.id === m.cityId),
    }));
  }
  const destinations = cities.filter((c) => c.id !== setup.home.id && c.currency === "USD");
  const destination = streamFor(setup.seed, "quick").pick(destinations);
  return [{ month: 0, role: "quick", city: setup.home, destination }];
}

export const initialState = { screen: "title" };

export function gameReducer(state, action) {
  switch (action.type) {
    // Title -> draft. game: { seed, home, mode, snapshotOnly }
    case "SETUP":
      return { screen: "draft", ...action.game, picks: [] };

    case "TOGGLE_PICK": {
      const picks = state.picks.includes(action.cardId)
        ? state.picks.filter((id) => id !== action.cardId)
        : [...state.picks, action.cardId];
      return { ...state, picks };
    }

    // Draft (or a preset on the title screen) -> the first month.
    // wallet: card objects, in the order they'll sit in the hand.
    case "START": {
      const { cities, game = {} } = action;
      const setup = { ...state, ...game };
      const length = setup.length === "year" ? "year" : "month";
      const itinerary = planGame({ ...setup, length }, cities);
      const wallet = length === "month" ? action.wallet.map(monthShare) : action.wallet;
      return {
        screen: "table",
        seed: setup.seed,
        home: setup.home,
        mode: setup.mode,
        length,
        snapshotOnly: Boolean(setup.snapshotOnly),
        wallet,
        itinerary,
        ledgers: Object.fromEntries(wallet.map((c) => [c.id, createLedger(c)])),
        month: 0,
        deal: null,
        index: 0,
        history: [],
        lastPayment: null,
        expired: [],
      };
    }

    // Merchants and the rate for this month's city have arrived.
    case "DEAL": {
      if (state.screen !== "table" || state.deal || action.month !== state.month) return state;
      const { city, role, destination } = state.itinerary[state.month];
      const purchases = dealMonth({
        seed: state.seed,
        month: state.month,
        role,
        city,
        destination,
        count: role === "quick" ? QUICK_PURCHASES : undefined,
        home: state.home,
        merchants: action.merchants,
        config: action.config,
        rate: action.rate,
      });
      return {
        ...state,
        deal: { purchases, source: action.source, rate: action.rate, ratesDate: action.ratesDate, ratesLive: action.ratesLive },
        index: 0,
      };
    }

    case "PAY": {
      if (state.screen !== "table" || !state.deal) return state;
      const purchase = state.deal.purchases[state.index];
      const card = state.wallet.find((c) => c.id === action.cardId);
      if (!purchase || !card) return state;

      const { ledger, receipt } = applyPurchase(card, state.ledgers[card.id], purchase);
      let ledgers = { ...state.ledgers, [card.id]: ledger };
      const credits = receipt.credits.map(({ index, label, cents }) => ({ index, label, cents }));
      const history = [...state.history, { purchase, cardId: card.id, credits }];
      const index = state.index + 1;
      const lastPayment = { purchase, cardId: card.id, receipt };

      if (index < state.deal.purchases.length) {
        return { ...state, ledgers, history, index, lastPayment };
      }

      // Last purchase of the month: credits whose period ended tear off.
      const expired = [];
      for (const c of state.wallet) {
        const result = endMonth(c, ledgers[c.id], state.month);
        ledgers = { ...ledgers, [c.id]: result.ledger };
        expired.push(...result.expired.map((e) => ({ ...e, cardId: c.id })));
      }
      return { ...state, ledgers, history, index, lastPayment, expired, screen: "monthEnd" };
    }

    case "NEXT_MONTH": {
      if (state.screen !== "monthEnd") return state;
      if (state.month >= state.itinerary.length - 1) return { ...state, screen: "statement" };
      return {
        ...state,
        screen: "table",
        month: state.month + 1,
        deal: null,
        index: 0,
        lastPayment: null,
        expired: [],
      };
    }

    case "RESUME":
      return action.saved;

    case "QUIT":
      return initialState;

    default:
      throw new Error(`Unknown action ${action.type}`);
  }
}

export const SAVED_SCREENS = new Set(["table", "monthEnd", "statement"]);
