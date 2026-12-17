# Best Card Forward

**Play it:** https://bybyyy.github.io/best-card-forward/

A credit card game for finding the cards that suit the way you spend. Draft a wallet of real cards, pay for real purchases at real businesses, and find out which cards earned their annual fees.

Card comparison sites give you a table. The real skills are knowing which card to pull out at the register, and knowing at the end of the year whether a card paid for itself given how you actually spent. This game makes you do both.

The original proposal and the build plan are in [`docs/`](docs/).

## How to play

1. **Pick where you live and how long to play.** Choose a home city, or let the game use your location for purchases in your own neighborhood. Then pick a game:
   - **Quick: one month** (the default). Twelve purchases at home, opening with a flight to another US city. A month can't carry a whole year's fee, so each card's fee and credits count as one month's share of its year (the annual fee ÷ 12), and welcome bonuses are left out.
   - **A full year.** Twelve months, eight at home and four trips, at least one of them abroad, with six purchases a month, welcome bonuses and credits that run all year.
2. **Draft a wallet.** Choose 2–5 of 17 real US cards (Chase, American Express, Capital One, Citi, Discover, Wells Fargo) with no more than $1,000 in annual fees between them. Filter the deck by kind of card (flat rate, everyday, dining, travel, premium travel, airline & hotel) and sort it by annual fee or name. Click a card to flip it to its main rates and fee; **All terms** opens its full terms in a pop-up.

   Or skip the draft with a ready-made wallet: **The Student**, **No Annual Fee**, **The Capital One Duo**, **The Chase Trifecta**, **The Poor Man's Trifecta** (Sapphire Preferred in place of the Reserve), **The Foodie**, **The Frequent Flyer**, **The Road Warrior** or **The Credit Chaser**, plus **Your last wallet** once you've played.
3. **Pay for each purchase.** Each purchase is at a real place near the city center, with an icon for its category and a one-line story of what you were doing ("Gas and a pack of gum at Phillips 66 on the way to work."). The stories are matched to the kind of place and don't repeat within a month. Under each card in your hand, the game shows its rate on that purchase and what the rate is worth: "3x on dining = 4.5% back" means 3 points a dollar at 1.5¢ a point, so compare the **% back**. For more of a challenge, turn on **Expert mode** in Settings: the % back is hidden, and you work out what each card's points are worth yourself.

   Pay by dragging a card onto the terminal, by clicking a card and pressing **Pay** or **Enter**, or with keys **1–5** and **Enter**. Click anywhere else (or press **Esc**) to put a card back. **Flip for rates** (or **F**) turns a card over to show its main rates and fee. The receipt under the terminal lists this month's payments, as many as fit in the window.
4. **Watch the details.** Monthly credits expire if you don't use them. Welcome bonuses need a certain amount of spending in your first months. Paying abroad with the wrong card costs a foreign transaction fee (3% on most cards that charge one). Each month's spending mix shifts, so a month spreads across groceries, dining, gas, transit, shopping and more instead of repeating one kind of place.
5. **Close out each month.** The month-end receipt marks every purchase where another card in your wallet would have done better, totals what the month's picks left on the table, and names the biggest miss. Credits you used, and the ones that expired unused, are listed below it.
6. **Read your statement.** It shows what each card earned against what it cost, a **KEEP / DOWNGRADE / CANCEL** verdict for each card, and your five most expensive picks. From there: **Play again, same wallet** (new purchases), **Same month, different wallet** (same purchases, to try other cards), **Share this month** (a link that deals someone else the same purchases; "year" in a full-year game) or **Back to home**.

The verdicts compare each card with a plain no-fee card that pays 1.5% on everything, and they leave the welcome bonus out. A welcome bonus pays only once, so it can't justify next year's fee. A card you never used gets CANCEL if it has a fee; a no-fee card you never used stays in the drawer (KEEP). In the quick game, fees and credits are a month's share, so the verdict says whether a card is on pace to pay for itself.

**Quit** (top right, during a game) asks before throwing a game away.

## APIs

All keyless and called from the browser, so the game runs on GitHub Pages with no server.

| API | What it does in the game | When it fails |
|---|---|---|
| [Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API) (OpenStreetMap) | The real restaurants, shops, stations and hotels you buy from. Each kind of place maps to a spending category and a price range. | After 8 seconds the game uses a bundled snapshot (`public/data/merchants/`) and shows an "offline deck" tag. If a backup server answers later, the next game uses it. |
| [Frankfurter](https://frankfurter.dev/) | Exchange rates for prices abroad, fetched once per game. | Bundled rates, shown with their date. |
| [Wikipedia REST](https://en.wikipedia.org/api/rest_v1/) | The photo and intro on each month's postcard. | A postcard with the city name only. |
| Geolocation | The "use my location" option for a game in your neighborhood. | You pick a home city from the list. |
| Web Share / Clipboard | Sharing a game's link. | Copies the link, or shows it to copy by hand. |
| localStorage / sessionStorage | Settings, best score, last wallet, and the game in progress, so a refresh resumes it. | Everything still works; nothing is saved. |

The next month's city is fetched while you play the current one, so you rarely wait on Overpass.

## Settings

Under **Settings** (top right, next to **Quit** during a game): theme (match the system, day, or night shift), motion (match the system or reduce), how prices abroad are shown (local and dollars, local only, dollars only), expert mode (off by default; hides the % back under each card), and sound (on by default). Every animation respects the system's reduced-motion setting as well as this one.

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
| `npm run balance` | Plays 1,500 random 2–5 card wallets over 30 dealt years and reports how each card does (`-- 300 10` for a quick run) |
| `npm run snapshot` | Refreshes the offline merchant files from Overpass (`-- tokyo paris` for just some cities) |
| `npm run og` | Redraws the link-preview image `public/og-image.jpg` (needs `npm run dev` running and Chrome) |

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).

## How it's built

React and Vite, with hand-written CSS and no UI framework. Each card's front is the issuer's own card art (`public/cards/`). The back is drawn in CSS in the art's main color (`artColor` in `cards.json`), with dark or light text, whichever reads better. If an image can't load, the front falls back to a CSS card with a brushed-metal, foil or plastic finish, a chip and an embossed number.

The pop-ups (a card's terms, quitting, Settings) are native modal `<dialog>` elements, so the browser handles focus, Esc and the backdrop. The category icons are small inline SVGs. Drag and drop uses [`@dnd-kit/core`](https://dndkit.com/), and screen changes use the View Transitions API where the browser has it. Light and dark mode both come from `light-dark()` color tokens in `src/styles/tokens.css`.

The purchase stories come from their own random stream, so adding or changing a line never changes which purchases a seed deals.

```
src/
  game/        the rules, as pure functions with no React: rules, dealing, the
               statement, money, the quick game's month shares, purchase stories
  api/         Overpass, Frankfurter, Wikipedia, storage; every call has a fallback
  state/       the game reducer
  screens/     Title, Draft, Table (the counter), MonthEnd, Statement
  components/  CreditCard, Terminal, Hand, PurchaseTicket, Postcard, CategoryIcon,
               TermsDialog, QuitButton, SettingsDrawer
  styles/      design tokens and global styles
public/cards/  issuer card art, one WebP per card id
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
- **Card art:** the official card images from each issuer's website (American Express, Capital One, Chase, Citi, Discover, Wells Fargo), cropped and converted to WebP. The artwork is the issuers' trademarked property, used here for a non-commercial class project.
- **Drag and drop:** [dnd kit](https://dndkit.com/) (MIT).

The cards are real US credit cards, with terms checked against the issuers' pages. Card names and trademarks belong to their issuers; this project isn't affiliated with or endorsed by any of them. Terms change often, so treat the numbers as a snapshot. Nothing here is financial advice.

How the real terms are simplified:

- **No travel portals.** Flights and hotels earn the rate for booking directly with the airline or hotel. Portal-only credits (like Venture X's $300 or the Strata cards' hotel credits) still count, without the Strata Premier's $500 minimum stay.
- **Merchant credits by category.** A credit tied to a merchant is counted against the matching game category under a generic name: Uber or Lyft is a rideshare credit (transit), Resy and OpenTable are restaurant credits (dining), StubHub is an event ticket credit (entertainment), DoorDash non-restaurant orders are grocery delivery, Blacklane is a chauffeur credit (transit), and Strata Elite's splurge credit (American Airlines, Best Buy, Live Nation, 1stDibs) covers flights, electronics, entertainment and shopping, without its two-brand limit. Membership credits (CLEAR, Walmart+, Equinox, Uber One, Apple, Peloton) aren't counted.
- **Welcome offers ÷5.** A game year deals about $7,000 of spending, so each real offer's spend requirement and bonus are divided by 5. **All terms** shows the real offer too. The quick game leaves welcome offers out.
- **Point values** are fixed: Ultimate Rewards, Membership Rewards, Capital One miles and the Strata cards' ThankYou points 1.5¢, SkyMiles 1.2¢, Hilton points 0.5¢, everything else 1¢.
- **Not modeled:** first-year annual fee waivers, Discover's Cashback Match, spend-unlocked perks (Delta's $200 flight credit, Hilton's free night), Strata Elite's 6x Citi Nights rate (the game has no time of day) and lounge passes, and "U.S. only" limits on bonus categories.

The CSS fallback card prints a number starting with `00` so it can't be mistaken for a real one.
