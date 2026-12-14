// Screen switcher. Owns the game reducer, loads the data files, deals each
// month once its merchants and exchange rate are ready, prefetches the next
// city, and saves the game to sessionStorage so a refresh resumes it.
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { loadGameData } from "./api/data.js";
import { getMerchants } from "./api/merchants.js";
import { getRates } from "./api/rates.js";
import { session } from "./api/storage.js";
import { getCitySummary } from "./api/wiki.js";
import { parseSeed } from "./game/deal.js";
import { gameReducer, initialState, SAVED_SCREENS } from "./state/gameReducer.js";
import { motionAllowed } from "./settings.jsx";
import QuitButton from "./components/QuitButton.jsx";
import SettingsDrawer from "./components/SettingsDrawer.jsx";
import Title from "./screens/Title.jsx";
import Draft from "./screens/Draft.jsx";
import Table from "./screens/Table.jsx";
import MonthEnd from "./screens/MonthEnd.jsx";
import Statement from "./screens/Statement.jsx";

const SAVE_KEY = "bcf:game:v2"; // v2: the real-card deck
const params = new URLSearchParams(window.location.search);
const challengeSeed = parseSeed(params.get("seed"));
// A shared link says how long its game is; without one it's the quick game.
const challengeLength = challengeSeed ? (params.get("len") === "year" ? "year" : "month") : null;

function restore() {
  const saved = session.get(SAVE_KEY);
  return saved && SAVED_SCREENS.has(saved.screen) ? saved : initialState;
}

export default function App() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [state, rawDispatch] = useReducer(gameReducer, undefined, restore);
  const stateRef = useRef(state);
  stateRef.current = state;

  // Actions that change the screen cross-fade with the View Transitions
  // API where it exists (and motion is welcome); everything else is instant.
  const dispatch = useCallback((action) => {
    const s = stateRef.current;
    const changesScreen =
      ["SETUP", "START", "NEXT_MONTH", "QUIT"].includes(action.type) ||
      (action.type === "PAY" && s.deal && s.index === s.deal.purchases.length - 1);
    if (changesScreen && motionAllowed() && document.startViewTransition) {
      const transition = document.startViewTransition(() => flushSync(() => rawDispatch(action)));
      // A transition cut short by the next one rejects `ready`; the update
      // itself still happens, so there's nothing to handle.
      transition.ready.catch(() => {});
    } else {
      rawDispatch(action);
    }
  }, []);

  // After a screen change, move focus to the new screen's heading so
  // keyboard and screen reader users land at the top of what's new.
  const firstScreen = useRef(true);
  useEffect(() => {
    if (firstScreen.current) {
      firstScreen.current = false;
      return;
    }
    document.querySelector("main h1")?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [state.screen, state.month]);

  useEffect(() => {
    loadGameData().then(setData, (err) => setLoadError(err.message));
  }, []);

  // Start the slow requests early: rates, and the default home city.
  useEffect(() => {
    if (!data) return;
    getRates(data.cities.map((c) => c.currency), data.ratesFallback);
    const home = data.cities.find((c) => c.id === "st-louis");
    getMerchants(home, data.config, { snapshotOnly: Boolean(challengeSeed) });
  }, [data]);

  // Save after every change mid-game; forget the game once it's left.
  useEffect(() => {
    if (SAVED_SCREENS.has(state.screen)) session.set(SAVE_KEY, state);
    else session.remove(SAVE_KEY);
  }, [state]);

  // Deal the month as soon as its merchants and rate are in.
  const needsDeal = state.screen === "table" && !state.deal;
  useEffect(() => {
    if (!data || !needsDeal) return;
    let cancelled = false;
    const { city } = state.itinerary[state.month];
    Promise.all([
      getRates(data.cities.map((c) => c.currency), data.ratesFallback),
      getMerchants(city, data.config, { snapshotOnly: state.snapshotOnly }),
    ]).then(([rates, { merchants, source }]) => {
      if (cancelled) return;
      dispatch({
        type: "DEAL",
        month: state.month,
        merchants,
        source,
        config: data.config,
        rate: rates.rates[city.currency] ?? 1,
        ratesDate: rates.date,
        ratesLive: rates.live,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [data, needsDeal, state.month, state.itinerary, state.snapshotOnly]);

  // While a month is played, fetch the next month's city in the background.
  useEffect(() => {
    if (!data || state.screen !== "table" || !state.deal) return;
    const next = state.itinerary[state.month + 1];
    if (!next) return;
    getMerchants(next.city, data.config, { snapshotOnly: state.snapshotOnly });
    getCitySummary(next.city.wiki);
  }, [data, state.screen, state.deal, state.month, state.itinerary, state.snapshotOnly]);

  if (loadError) {
    return (
      <main className="screen">
        <h1>Best Card Forward</h1>
        <p>The game's data didn't load ({loadError}). Check your connection and reload the page.</p>
      </main>
    );
  }
  if (!data) {
    return (
      <main className="screen">
        <p>Shuffling the deck…</p>
      </main>
    );
  }

  const props = { state, dispatch, data };
  let screen;
  switch (state.screen) {
    case "draft":
      screen = <Draft {...props} />;
      break;
    case "table":
      screen = <Table {...props} />;
      break;
    case "monthEnd":
      screen = <MonthEnd {...props} />;
      break;
    case "statement":
      screen = <Statement {...props} />;
      break;
    default:
      screen = <Title {...props} challengeSeed={challengeSeed} challengeLength={challengeLength} />;
  }
  // Tools in the top right: Quit while a game is under way, and Settings.
  const inGame = state.screen === "table" || state.screen === "monthEnd";
  return (
    <>
      <div className="top-bar">
        {inGame && <QuitButton onQuit={() => dispatch({ type: "QUIT" })} />}
        <SettingsDrawer />
      </div>
      {screen}
    </>
  );
}
