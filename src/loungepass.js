// loungepass.js — who may walk into an airport lounge without anything else to show.
//
// The owner's rule (5 Dec 2026): the promo code BONO, or the ALL-LOUNGE PASS bought at the Card Desk (or at the
// lounge reception), opens EVERY lounge: the Sky Lounge, the Paddock Club, the Ten-Hour Club, the old 10- and
// 20-badge lounges. No badge or coin check may stand in the way once you have one of them. The Rosso Racing Lounge
// (ferrarilounge.js) is free for everybody anyway.
//
// main.js keeps the promo flag in localStorage ('tcnm_promo' = 'bono', see applyPromo), so it is read from there:
// the lounges do not need main.js to hand it over.
export const ALL_LOUNGE_PASS = 'shop_bank_all_lounge_pass';      // the item's id (shop.js gives a store item 'shop_' + store + '_' + slug)
export const ALL_LOUNGE_PASS_PRICE = 1500;

export function promoOn() {
  try {
    const v = typeof localStorage !== 'undefined' && localStorage.getItem('tcnm_promo');
    return v === 'bono' || v === 'bono12121';
  } catch (e) { return false; }
}
// owns: (itemId) => bool, as main.js's ownsItem (in the inventory or the backpack)
export function hasPass(owns) { return !!(owns && owns(ALL_LOUNGE_PASS)); }
// why you may go into any lounge: 'promo', 'pass' or null
export function allLoungeAccess(owns) { return promoOn() ? 'promo' : hasPass(owns) ? 'pass' : null; }
export const accessWords = (why) => (why === 'promo' ? 'your promo code' : 'your All-Lounge Pass');
