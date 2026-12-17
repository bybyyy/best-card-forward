// One-sentence stories for purchases: what you were doing when you paid.
// Each kind of place (the OpenStreetMap value a merchant came from, like
// "cafe" or "supermarket") has its own lines; a merchant without a kind
// (a stand-in name) uses its category's lines. {name} is the merchant and
// {dest} a flight's destination, filled in when the story is shown.
//
// dealMonth picks the lines: each month shuffles every list once and deals
// from it in order, so the same line doesn't come up twice in a month.

const LINES = {
  restaurant: [
    "You take your parents to dinner at {name} for your mom's birthday.",
    "Date night at {name}: you split an appetizer and argue over dessert.",
    "You celebrate a friend's new job with a long dinner at {name}.",
    "The team's farewell lunch is at {name}, and you put it on your card.",
    "You finally try {name}, the place everyone online keeps talking about.",
    "A rainy Tuesday calls for a sit-down dinner at {name}.",
    "You and your roommates finally use that reservation at {name}.",
    "Brunch at {name} turns into a three-hour catch-up with an old friend.",
  ],
  cafe: [
    "You grab an oat latte at {name} before an early meeting.",
    "You camp out at {name} with a laptop and a cold brew all afternoon.",
    "A croissant and a cortado at {name} fix the Monday mood.",
    "You meet a classmate at {name} to study for finals.",
    "You buy a friend's coffee at {name}, since you owe them one.",
    "A quick espresso at {name} on the walk to the train.",
  ],
  fast_food: [
    "After a concert, you stop at {name} for a late-night bite.",
    "You grab a quick lunch at {name} between errands.",
    "Nobody wants to cook, so you pick up dinner from {name}.",
    "You treat your little cousins to lunch at {name}.",
    "A drive-through stop at {name} on the way back from the gym.",
  ],
  bar: [
    "You meet friends for happy hour at {name} after work.",
    "Trivia night at {name}: your team comes third, and you buy the round.",
    "You catch the game at {name} with your brother.",
    "Cocktails at {name} to celebrate a friend's birthday.",
    "One drink at {name} turns into the whole evening.",
  ],
  pub: [
    "You split a pitcher with coworkers at {name} on a Friday.",
    "A pint and fish and chips at {name} after a long walk.",
    "Pub quiz at {name}: you lose, but you buy the winners a round anyway.",
    "You watch the match at {name} with a crowd of strangers.",
  ],
  fuel: [
    "You fill up at {name} before a weekend drive out of town.",
    "The low-fuel light comes on, so you pull into {name}.",
    "Gas and a pack of gum at {name} on the way to work.",
    "You top off the tank at {name} before an airport pickup.",
    "A road trip starts with a full tank at {name}.",
  ],
  pharmacy: [
    "You pick up a prescription and some cough drops at {name}.",
    "Allergy season sends you to {name} for antihistamines and tissues.",
    "You restock sunscreen and toothpaste at {name}.",
    "Cold medicine and orange juice from {name}: you're coming down with something.",
    "A last-minute birthday card and some vitamins from {name}.",
  ],
  cinema: [
    "You see the new blockbuster at {name}, large popcorn included.",
    "Movie night at {name} with your roommates.",
    "You catch a late showing at {name} after a long week.",
    "A matinee at {name} to get out of the heat.",
  ],
  theatre: [
    "Two tickets to a show at {name} for your anniversary.",
    "A friend's play opens at {name}, and you're in the second row.",
    "You splurge on seats for a touring musical at {name}.",
    "Comedy night at {name} with your college friends.",
  ],
  museum: [
    "You spend a slow Sunday at {name} and leave with a postcard.",
    "A new exhibit opens at {name}, and you go with your sister.",
    "You take visiting family to {name} for the afternoon.",
    "You finally buy a membership at {name} after the third visit.",
  ],
  supermarket: [
    "Your weekly grocery run at {name}, with a cart fuller than planned.",
    "You stock up at {name} for a week of meal prep.",
    "Hosting tonight: snacks and drinks from {name} for eight people.",
    "You shop at {name} for a Sunday dinner with friends.",
    "The fridge is empty, so it's a big trip to {name}.",
    "You pick up ingredients at {name} to try a new recipe.",
  ],
  convenience: [
    "Milk, eggs and a snack from {name} on the way home.",
    "You grab a sandwich and a drink at {name} between classes.",
    "A late-night snack run to {name}.",
    "Paper towels and a bag of ice from {name} for a party.",
  ],
  bakery: [
    "You pick up a birthday cake at {name} for the office.",
    "Fresh bread and a few pastries from {name} for the weekend.",
    "A box of cookies from {name} to bring to a friend's dinner.",
    "You can't walk past {name} without buying a cinnamon roll.",
  ],
  clothes: [
    "You buy a new jacket at {name} before the weather turns.",
    "A job interview next week sends you to {name} for a shirt.",
    "You find a pair of jeans on sale at {name}.",
    "Wedding season: you find something to wear at {name}.",
    "Running shoes from {name}, because this is the month you start jogging.",
  ],
  department_store: [
    "You buy your dad's birthday present at {name}.",
    "New sheets and towels from {name} for the guest room.",
    "A sale at {name} gets you a coat and a scarf.",
    "The coffee maker finally died, so you replace it at {name}.",
  ],
  books: [
    "You leave {name} with two novels and a notebook you didn't need.",
    "A cookbook from {name} as a housewarming gift.",
    "You pick up next month's book-club pick at {name}.",
    "A rainy afternoon browsing at {name} ends at the register.",
  ],
  electronics: [
    "Your headphones break, so you replace them at {name}.",
    "A new phone charger and case from {name}.",
    "You buy a monitor at {name} for the home office.",
    "A second controller from {name}, just in time for game night.",
    "A smart speaker from {name} as a gift for your parents.",
  ],
  hotel: [
    "You check in at {name} for the trip, with a view of the city.",
    "Three nights at {name}, booked at the last minute.",
    "You stay at {name} for a friend's wedding weekend.",
    "You splurge on a room at {name} that comes with a real breakfast.",
  ],
  // A hotel in your own city (the quick game's month at home).
  "hotel-home": [
    "A staycation weekend at {name}, ten minutes from home.",
    "Family's in town, and you put them up at {name}.",
    "You book a night at {name} for an anniversary surprise.",
  ],
  station: [
    "You buy a week's transit pass at {name}.",
    "You catch the train from {name} to meet a friend across town.",
    "A ride from {name} out to the airport.",
    "Running late, you hop on at {name} instead of walking.",
  ],
  flights: [
    "You book a round trip to {dest} for a long weekend.",
    "A friend's wedding in {dest} means a flight booked months ahead.",
    "You fly to {dest} for a conference and stay a few extra days.",
    "Cheap fares to {dest} were too good to pass up.",
    "You book a flight to {dest} to visit your grandparents.",
  ],
  entertainment: [
    "A night out at {name} with friends.",
    "You buy two tickets at {name} for Saturday.",
    "An afternoon at {name} to try something new.",
  ],
  shopping: [
    "You find a gift for a friend at {name}.",
    "A little retail therapy at {name} after a long week.",
    "You pick up a few things you've been meaning to buy at {name}.",
  ],
};

// A merchant without a kind of place uses its category's lines.
const BY_CATEGORY = {
  dining: "restaurant",
  groceries: "supermarket",
  gas: "fuel",
  drugstore: "pharmacy",
  entertainment: "entertainment",
  shopping: "shopping",
  electronics: "electronics",
  hotels: "hotel",
  transit: "station",
  flights: "flights",
};
const KIND_ALIASES = { chemist: "pharmacy" };

// Which list a purchase's story comes from.
export function storyKey(purchase, role) {
  if (purchase.category === "flights") return "flights";
  if (purchase.category === "hotels" && role !== "trip") return "hotel-home";
  const kind = KIND_ALIASES[purchase.kind] ?? purchase.kind;
  if (kind && LINES[kind]) return kind;
  return BY_CATEGORY[purchase.category] ?? null;
}

export function storyLines(key) {
  return LINES[key] ?? [];
}

// The story as shown, or null if the purchase has none.
export function storyText(purchase) {
  if (!purchase.story) return null;
  return purchase.story.replace("{name}", purchase.merchant).replace("{dest}", purchase.destination ?? "somewhere new");
}
