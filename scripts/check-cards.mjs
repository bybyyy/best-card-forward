// Checks public/data/cards.json against the rules' card format.
// Run with: npm run check:cards
import { existsSync, readFileSync } from "node:fs";
import { validateDeck } from "../src/game/rules.js";

const root = new URL("../public/data/", import.meta.url);
const cardsFile = new URL("cards.json", root);

if (!existsSync(cardsFile)) {
  console.log("No public/data/cards.json yet. See docs/PLAN.md §4 for the format.");
  process.exit(1);
}

const cards = JSON.parse(readFileSync(cardsFile, "utf8"));
const categories = Object.keys(
  JSON.parse(readFileSync(new URL("categories.json", root), "utf8")).categories
);
const errors = validateDeck(cards, categories);

if (errors.length > 0) {
  console.log(errors.map((e) => `✗ ${e}`).join("\n"));
  process.exit(1);
}
console.log(`✓ ${cards.length} cards look good.`);
