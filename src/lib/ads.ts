// Spoken messages for free accounts, read aloud by the phone's own voice (no cost).
// To add or change a message, edit the list below. Keep each one short (about 10 to 15 seconds).

// Switch to true once people can really buy Premium. The closing line changes.
const PREMIUM_LIVE = false;

const ENDING = PREMIUM_LIVE ? "Find Premium in the menu." : "Premium is coming soon.";

const MESSAGES = [
  "Here is a fact you can use at dinner tonight: octopuses have three hearts. Imagine how impressed everyone will be. Premium brings you more curious stories like this, every day, and no ads. Yes, including this one.",
  "Quick question. Why wouldn't you spend a few euros to impress everyone with your random knowledge? Nobody has ever regretted knowing that a day on Venus is longer than its year. Premium brings you more stories, more questions, and no ads.",
  "A fact worth a few euros: the Eiffel Tower grows taller in summer, by around fifteen centimetres, because the heat expands the iron. Premium brings you plenty more of these, and it takes the ads away.",
  "Be honest. Do you really want to be the person who says, I don't know, at the next dinner party, when you could be the person who knows that wombats make cube shaped droppings? Premium. More facts, fewer excuses.",
  "Did you know there are more trees on Earth than stars in our galaxy? Now imagine telling that to your friends at exactly the right moment. Premium brings you more stories and questions every day, and silence from us.",
  "An embarrassing question: how many times this week did you want to say, I read somewhere that, and then could not finish the sentence? Premium helps with that. More stories, more answers, no ads.",
  "Fun fact, on the house: Oxford University is older than the Aztec Empire. For a few euros, Premium brings you far more where that came from, and no more messages from us.",
  "Scotland's national animal is the unicorn. You are welcome. Imagine what you could say with Premium: more stories every day, more answers to your questions, and no interruptions from us.",
  "Your friends think you are a curious person. Premium lets you prove it. More curious stories, more questions every day, and no ads.",
  "Bananas are berries, but strawberries are not. Think about that for a moment. Then think about the few euros that stand between you and a lot more moments like that. Premium.",
  "This message was brought to you by your own curiosity, and a small wish to keep the lights on. Premium removes the ads and pays for more stories. Everyone wins, especially the people you impress.",
];

let last = -1;

/** Picks a message, never the same one twice in a row. */
export function pickAd(): string {
  let index = Math.floor(Math.random() * MESSAGES.length);
  if (index === last) index = (index + 1) % MESSAGES.length;
  last = index;
  return `${MESSAGES[index]} ${ENDING}`;
}
