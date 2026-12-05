// paddockpass.js — who may go into the paddock at COTA (asked for by the owner, 5 Dec 2026: passes ordered on the
// phone come to the Four Seasons mail room, and once collected they open the gated areas at COTA).
//
// The pass itself (the item 'fs_paddock_pass', its ordering on the phone and the pickup at the mail room) is in
// fourseasons.js. The paddock's fence, turnstiles and guards are the COTA paddock's own (cotapaddock.js, built by the
// paddock thread); they ask this one check, so every gate at COTA agrees on who gets in.
import { PADDOCK_PASS } from './fourseasons.js';
import { promoOn } from './loungepass.js';

export { PADDOCK_PASS };
// the BONO promo code, or the COTA Paddock Pass in the inventory or the backpack. owns: (itemId) => bool (main.js ownsItem)
export function hasPaddockPass(owns) { return promoOn() || !!(owns && owns(PADDOCK_PASS)); }
