// Settings, in a native modal <dialog> that slides in from the side.
// The browser handles focus, Esc, the backdrop and returning focus to the
// Settings button; closedby="any" adds click-outside where supported.
import { useEffect, useRef, useState } from "react";
import { useSettings } from "../settings.jsx";
import { play } from "../sound.js";
import "./SettingsDrawer.css";

function useMedia(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

function Choice({ name, value, current, onChange, children, autoFocus }) {
  return (
    <label className="choice">
      <input type="radio" name={name} value={value} checked={current === value} onChange={() => onChange(value)} autoFocus={autoFocus} />
      <span>{children}</span>
    </label>
  );
}

export default function SettingsDrawer() {
  const settings = useSettings();
  const { update } = settings;
  const ref = useRef(null);
  const systemDark = useMedia("(prefers-color-scheme: dark)");
  const systemReduce = useMedia("(prefers-reduced-motion: reduce)");

  return (
    <>
      <button type="button" className="tool" onClick={() => ref.current.showModal()}>
        <svg className="tool-icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M2 4h7M13 4h1M2 12h1M7 12h7M2 8h3M9 8h5" />
          <circle cx="11" cy="4" r="1.6" />
          <circle cx="5" cy="12" r="1.6" />
          <circle cx="7" cy="8" r="1.6" />
        </svg>
        Settings
      </button>
      <dialog ref={ref} className="drawer" aria-labelledby="settings-title" closedby="any">
        <div className="drawer-inner">
          <h1 id="settings-title">Settings</h1>

          <fieldset>
            <legend>Theme</legend>
            <Choice name="theme" value="system" current={settings.theme} onChange={(theme) => update({ theme })} autoFocus={settings.theme === "system"}>
              Match my system <span className="hint">(now {systemDark ? "night" : "day"})</span>
            </Choice>
            <Choice name="theme" value="light" current={settings.theme} onChange={(theme) => update({ theme })} autoFocus={settings.theme === "light"}>
              Day
            </Choice>
            <Choice name="theme" value="dark" current={settings.theme} onChange={(theme) => update({ theme })} autoFocus={settings.theme === "dark"}>
              Night shift
            </Choice>
          </fieldset>

          <fieldset>
            <legend>Motion</legend>
            <Choice name="motion" value="system" current={settings.motion} onChange={(motion) => update({ motion })}>
              Match my system <span className="hint">(now {systemReduce ? "reduced" : "full"})</span>
            </Choice>
            <Choice name="motion" value="reduce" current={settings.motion} onChange={(motion) => update({ motion })}>
              Reduce motion <span className="hint">(no flips, tears or printing)</span>
            </Choice>
          </fieldset>

          <fieldset>
            <legend>Prices abroad</legend>
            <Choice name="currency" value="both" current={settings.currency} onChange={(currency) => update({ currency })}>
              Local and dollars <span className="hint">(¥1,230 ($7.59))</span>
            </Choice>
            <Choice name="currency" value="local" current={settings.currency} onChange={(currency) => update({ currency })}>
              Local only <span className="hint">(¥1,230)</span>
            </Choice>
            <Choice name="currency" value="usd" current={settings.currency} onChange={(currency) => update({ currency })}>
              Dollars only <span className="hint">($7.59)</span>
            </Choice>
          </fieldset>

          <fieldset>
            <legend>Hints</legend>
            <label className="choice">
              <input type="checkbox" checked={settings.expert} onChange={(e) => update({ expert: e.target.checked })} />
              <span>
                Expert mode <span className="hint">(hide the % back under each card: work out what a point is worth yourself)</span>
              </span>
            </label>
          </fieldset>

          <fieldset>
            <legend>Sound</legend>
            <label className="choice">
              <input
                type="checkbox"
                checked={settings.sound}
                onChange={(e) => {
                  update({ sound: e.target.checked });
                  play("approved", { enabled: e.target.checked });
                }}
              />
              <span>
                Terminal beeps, tearing paper, stamps <span className="hint">(on by default)</span>
              </span>
            </label>
          </fieldset>

          <form method="dialog">
            <button type="submit" className="primary">
              Done
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
