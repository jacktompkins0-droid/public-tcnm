// ferraricard.js — the Rosso Racing UniCredit Card: 10% off anything Rosso Racing in the game.
//
// The owner asked for it on 9 Dec 2026, with the Rosso Racing Cool-Down Room at the Turn 15 Fan Village (cota-ferrari-cooldown.js),
// where it is handed out free to anyone with a pass. It is a real wallet card (shop.js items with card: true show up in
// Apple Pay's Wallet), and it is also remembered in localStorage so any file can ask for the discount without main.js.
//
//   hasFerrariCard()          true once the card has been given (or the player holds the item)
//   isFerrariThing(item)      a shop item that is Rosso Racing's: its name, its note, its store or a Rosso Racing grand prix model
//   ferrariPrice(price, on)   the price with 10% off (rounded) when `on` and the card is held
export const FERRARI_CARD_KEY = 'tcnm_ferrari_unicredit';
export const FERRARI_OFF = 0.1;

export function hasFerrariCard() {
  try { return localStorage.getItem(FERRARI_CARD_KEY) === '1'; } catch (e) { return false; }
}
export function giveFerrariCard() {
  try { localStorage.setItem(FERRARI_CARD_KEY, '1'); } catch (e) { /* this visit only */ }
}
const FERRARI_WORDS = /ferrari|racing team|home base|fast horse/i;
export function isFerrariThing(x) {
  if (!x || !x.price || x.card) return false;
  return FERRARI_WORDS.test(x.name || '') || FERRARI_WORDS.test(x.sub || '') || /ferrari/i.test(x.store || '') || !!x.ferrari;
}
export function ferrariPrice(price, on = true) {
  return on && price > 0 && hasFerrariCard() ? Math.max(1, Math.round(price * (1 - FERRARI_OFF))) : price;
}
