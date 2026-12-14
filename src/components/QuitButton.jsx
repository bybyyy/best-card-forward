// The Quit key in the top bar, and the pop-up that asks before quitting.
// A native modal <dialog>: Esc, a click outside or "Keep playing" all
// close it without quitting; focus starts on "Keep playing", the safe choice,
// and returns to the Quit key afterwards.
import { useMemo, useRef } from "react";
import { lightDismissProps } from "./lightDismiss.js";
import "./PanelDialog.css";

export default function QuitButton({ onQuit }) {
  const ref = useRef(null);
  const dismiss = useMemo(() => lightDismissProps(ref), []);

  function onClose() {
    const choice = ref.current.returnValue;
    ref.current.returnValue = ""; // Esc and click-outside set no value
    if (choice === "quit") onQuit();
  }

  return (
    <>
      <button type="button" className="tool" aria-haspopup="dialog" onClick={() => ref.current.showModal()}>
        <svg className="tool-icon" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M9 3H3v10h6M7 8h7M11 5l3 3-3 3" />
        </svg>
        Quit
      </button>
      <dialog
        ref={ref}
        className="panel-dialog quit-dialog"
        aria-labelledby="quit-title"
        aria-describedby="quit-text"
        closedby="any"
        onClose={onClose}
        {...dismiss}
      >
        <div className="panel-dialog-inner">
          <p className="eyebrow">Leaving the counter</p>
          <h1 id="quit-title">Quit this game?</h1>
          <p id="quit-text">You'll go back to the title screen, and the purchases you've paid for so far won't be saved.</p>
          <form method="dialog" className="panel-dialog-actions">
            <button type="submit" value="stay">
              Keep playing
            </button>
            <button type="submit" value="quit" className="danger">
              Quit game
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
