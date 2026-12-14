# Best Card Forward

**Play it:** https://bybyyy.github.io/best-card-forward/

A credit card game. Draft a wallet, spend a year at real businesses in real cities, and find out whether your cards earned their annual fees.

Card comparison sites give you a table. The real skills are knowing which card to pull out at the register, and knowing at the end of the year whether a card paid for itself given how you actually spent. This game makes you do both.

Final project for CSE 2004. The original proposal and the build plan are in [`docs/`](docs/).

## How to play

1. **Pick where you live.** Choose a home city, or let the game use your location for a year in your own neighborhood.
2. **Draft a wallet.** Choose 3–5 of 15 real US cards (Chase, American Express, Capital One, Citi, Discover, Wells Fargo) with no more than $1,000 in annual fees between them. Click a card to flip it and read the back. Or start with a ready-made wallet.
3. **Play twelve months.** Eight are at home and four are trips, at least one of them abroad. Each month deals six purchases at real places near the city center. Pay each one by dragging a card onto the terminal, by tapping a card and pressing **Pay**, or with keys **1–5** and **Enter** (**F** flips the focused card).
4. **Watch the details.** Monthly credits expire if you don't use them. Welcome bonuses need a certain amount of spending in your first months. Paying abroad with the wrong card costs a foreign transaction fee (3% on most cards that charge one).
5. **Read your statement.** It shows what each card earned against what it cost, a **KEEP / DOWNGRADE / CANCEL** verdict for each card, and your five most expensive picks. **Share this year** sends a link that deals someone else the same purchases.

The verdicts compare each card with a plain no-fee card that pays 1.5% on everything, and they leave the welcome bonus out. A welcome bonus pays only once, so it can't justify next year's fee.

## APIs

All keyless and called from the browser, so the game runs on GitHub Pages with no server.

| API | What it does in the game | When it fails |
|---|---|---|
| [Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API) (OpenStreetMap) | The real restaurants, shops, stations and hotels you buy from. Each kind of place maps to a spending category and a price range. | After 8 seconds the game uses a bundled snapshot (`public/data/merchants/`) and shows an "offline deck" tag. If a backup server answers later, the next game uses it. |
| [Frankfurter](https://frankfurter.dev/) | Exchange rates for prices abroad, fetched once per game. | Bundled rates, shown with their date. |
| [Wikipedia REST](https://en.wikipedia.org/api/rest_v1/) | The photo and intro on each month's postcard. | A postcard with the city name only. |
| Geolocation | The "use my location" option for a year in your neighborhood. | You pick a home city from the list. |
| Web Share / Clipboard | Sharing a year's link. | Copies the link, or shows it to copy by hand. |
| localStorage / sessionStorage | Settings, best score, last wallet, and the game in progress, so a refresh resumes it. | Everything still works; nothing is saved. |

The next month's city is fetched while you play the current one, so you rarely wait on Overpass.

## Settings

Under **Settings** (top right): theme (match the system, day, or night shift), motion (match the system or reduce), how prices abroad are shown (local and dollars, local only, dollars only), and sound (off by default). Every animation respects the system's reduced-motion setting as well as this one.

## Running it locally

```bash
npm install
npm run dev
```

Then open http://localhost:5173/best-card-forward/.

| Command | What it does |
|---|---|
| `npm test` | Rules, dealing, statement and API-fallback tests (Node's built-in test runner) |
| `npm run build` | Production build into `dist/` |
| `npm run check:cards` | Checks `public/data/cards.json` and names any mistake |
| `npm run balance` | Plays 2,000 random wallets over 40 dealt years and reports how each card does |
| `npm run snapshot` | Refreshes the offline merchant files from Overpass (`-- tokyo paris` for just some cities) |
| `npm run og` | Redraws the link-preview image `public/og-image.jpg` (needs `npm run dev` running and Chrome) |

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).

## How it's built

React and Vite, with hand-written CSS and no UI framework. Every card finish (brushed metal, holographic foil, plastic, clear acrylic), the chip and the embossed numbers are pure CSS. Drag and drop uses [`@dnd-kit/core`](https://dndkit.com/), and screen changes use the View Transitions API where the browser has it.

```
src/
  game/        the rules, as pure functions with no React: rules, dealing, statement, money
  api/         Overpass, Frankfurter, Wikipedia, storage; every call has a fallback
  state/       the game reducer
  screens/     Title, Draft, Table (the counter), MonthEnd, Statement
  components/  CreditCard, Terminal, Hand, PurchaseTicket, Postcard, SettingsDrawer
  styles/      design tokens and global styles
public/data/   cards, cities, categories, fallback rates and merchants
scripts/       card checker, balance simulation, Overpass snapshot, preview image
tests/         node:test suites, including a hand-checked ten-purchase year
```

All money is kept in whole US cents. The rules are checked against a worked example in `tests/statement.test.js`, with every number calculated by hand in the comments.

## Credits

- **Map data** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/). Every merchant name in the game, live or from the snapshots, comes from OpenStreetMap.
- **Exchange rates** from [Frankfurter](https://frankfurter.dev/), which publishes the European Central Bank's reference rates.
- **City photos and introductions** from [Wikipedia](https://en.wikipedia.org/), under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each postcard links to its article.
- **Fonts:** [Instrument Sans](https://github.com/Instrument/instrument-sans) and [Martian Mono](https://github.com/evilmartians/mono), both under the SIL Open Font License, self-hosted through [Fontsource](https://fontsource.org/).
- **Drag and drop:** [dnd kit](https://dndkit.com/) (MIT).

The cards are real US credit cards, with terms checked against the issuers' pages (and The Points Guy where an issuer page couldn't be read) on December 16, 2026. Card names and trademarks belong to their issuers; this project isn't affiliated with or endorsed by any of them, and the card art is drawn in CSS, not copied. Terms change often, so treat the numbers as a snapshot. Nothing here is financial advice.

How the real terms are simplified:

- **No travel portals.** Flights and hotels earn the rate for booking directly with the airline or hotel. Portal-only credits (like Venture X's $300) still count.
- **Merchant credits by category.** A credit tied to a merchant is counted against the matching game category under a generic name: Uber or Lyft is a rideshare credit (transit), Resy and OpenTable are restaurant credits (dining), StubHub is an event ticket credit (entertainment), DoorDash non-restaurant orders are grocery delivery. Membership credits (CLEAR, Walmart+, Equinox, Uber One, Apple, Peloton) aren't counted.
- **Welcome offers ÷5.** A game year deals about $7,000 of spending, so each real offer's spend requirement and bonus are divided by 5. The card back shows the real offer too.
- **Point values** are fixed: Ultimate Rewards, Membership Rewards and Capital One miles 1.5¢, SkyMiles 1.2¢, Hilton points 0.5¢, everything else 1¢.
- **Not modeled:** first-year annual fee waivers, Discover's Cashback Match, spend-unlocked perks (Delta's $200 flight credit, Hilton's free night), and "U.S. only" limits on bonus categories.

Card numbers start with `00` so they can't be mistaken for real ones.
