// Click-outside-to-close for a modal <dialog closedby="any">, for browsers
// without `closedby` (Safari). Where it's supported this adds nothing.
// Checks the pointer position, not the target: the dialog is also the
// target for clicks on its own padding. Press and release both have to be
// outside, so a text selection that ends on the backdrop doesn't close it.
const NATIVE = typeof HTMLDialogElement !== "undefined" && "closedBy" in HTMLDialogElement.prototype;

function outside(e, dialog) {
  const r = dialog.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
}

// Spread the result onto the <dialog>. `ref` is the dialog's ref.
export function lightDismissProps(ref) {
  if (NATIVE) return {};
  let pressedOutside = false;
  return {
    onPointerDown: (e) => {
      pressedOutside = outside(e, ref.current);
    },
    onPointerUp: (e) => {
      if (pressedOutside && outside(e, ref.current)) ref.current.close();
    },
  };
}
