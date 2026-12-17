// A small line icon for each spending category, drawn on a 16-unit grid in
// the same stroke style as the Quit and Settings icons. Decoration only:
// the category is always named in text next to it.
import "./CategoryIcon.css";

// Each icon is a list of SVG elements: ["path", d] or ["circle", cx, cy, r].
export const CATEGORY_ICONS = {
  // Fork and knife.
  dining: [
    ["path", "M4.5 2v4.5a1.5 1.5 0 0 0 3 0V2M6 8v6"],
    ["path", "M11.5 14V2c-1.4.8-2.2 2.6-2.2 5v1.5h2.2"],
  ],
  // A basket with a handle.
  groceries: [
    ["path", "M2 6.5h12l-1.4 7H3.4z"],
    ["path", "M5 6.5 7 2.5M11 6.5 9 2.5M6 9v2.5M10 9v2.5"],
  ],
  // A fuel pump and its hose.
  gas: [
    ["path", "M3 14V3.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V14M2 14h8M3 7h6"],
    ["path", "M9 5.5h1.5L12 7v4.5a1 1 0 0 0 2 0V6.5L12.5 5"],
  ],
  // The front of a train.
  transit: [
    ["path", "M4.5 2h7a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 3 10.5v-7A1.5 1.5 0 0 1 4.5 2zM3 7h10"],
    ["path", "M5.5 12 4 14.5M10.5 12l1.5 2.5"],
    ["circle", 5.75, 9.5, 0.6],
    ["circle", 10.25, 9.5, 0.6],
  ],
  // A pharmacy cross.
  drugstore: [["path", "M6 2.5h4V6h3.5v4H10v3.5H6V10H2.5V6H6z"]],
  // A ticket with a perforation.
  entertainment: [
    ["path", "M2 4.5h12V7a1 1 0 0 0 0 2v2.5H2V9a1 1 0 0 0 0-2z"],
    ["path", "M10.5 5v1M10.5 7.5v1M10.5 10v1"],
  ],
  // A shopping bag.
  shopping: [
    ["path", "M3 5.5h10l-.8 8.5H3.8z"],
    ["path", "M6 7V4.5a2 2 0 0 1 4 0V7"],
  ],
  // A laptop.
  electronics: [
    ["path", "M3.5 3.5h9a.5.5 0 0 1 .5.5v6.5H3V4a.5.5 0 0 1 .5-.5z"],
    ["path", "M1.5 12.5h13"],
  ],
  // A bed with a pillow.
  hotels: [
    ["path", "M2 13V3.5M2 10h12v3M14 10V8.5A1.5 1.5 0 0 0 12.5 7H7v3"],
    ["circle", 4.5, 8.2, 1.2],
  ],
  // A plane seen from above.
  flights: [
    ["path", "M8 1.8c.6 0 1 .7 1 1.4V6.3l5 2.9v1.4L9 9.2v2.9l1.6 1.2v1.1L8 13.7l-2.6.7v-1.1L7 12.1V9.2l-5 1.4V9.2l5-2.9V3.2c0-.7.4-1.4 1-1.4z"],
  ],
};

export default function CategoryIcon({ category, className = "" }) {
  const parts = CATEGORY_ICONS[category];
  if (!parts) return null;
  return (
    <svg className={`cat-icon ${className}`} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {parts.map(([tag, ...a], i) =>
        tag === "circle" ? <circle key={i} cx={a[0]} cy={a[1]} r={a[2]} /> : <path key={i} d={a[0]} />
      )}
    </svg>
  );
}
