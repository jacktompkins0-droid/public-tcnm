// paddockpass.js — who may go into the paddock at TX Speedway (asked for by the owner, 5 Dec 2026: passes ordered on the
// phone come to the Four Seasons mail room, and once collected they open the gated areas at TX Speedway).
//
// The pass itself (the item 'fs_paddock_pass', its ordering on the phone and the pickup at the mail room) is in
// fourseasons.js. The paddock's fence, turnstiles and guards are the TX Speedway paddock's own (cotapaddock.js, built by the
// paddock thread); they ask this one check, so every gate at TX Speedway agrees on who gets in.
import { PADDOCK_PASS, paddockPassValid, paddockPassExpired, passWeekend, weekendNow } from './fourseasons.js';
import { promoOn } from './loungepass.js';

export { PADDOCK_PASS };
// the BONO promo code, or THIS race weekend's TX Speedway Paddock Pass in the inventory or the backpack (a pass is good for one
// weekend, Friday to Sunday: see fourseasons.js). owns: (itemId) => bool (main.js ownsItem)
export function hasPaddockPass(owns) { return promoOn() || paddockPassValid(owns); }
// what the gate says when it turns you away
export function passRefusal(owns) {
  if (paddockPassExpired(owns)) return `⛔ Beep! This Paddock Pass was for Race Weekend ${passWeekend()}, and it is Race Weekend ${weekendNow()} now. Order this weekend's pass in the 📦 Orders app on your phone and pick it up at the Four Seasons mail room.`;
  return '⛔ No paddock pass, no entry. Order a TX Speedway Paddock Pass in the 📦 Orders app on your phone and pick it up at the Four Seasons mail room, then come back.';
}

// ---- the Driver Ride Pass (asked for 9 Dec 2026): ride with the drivers in their team cars and buses (driverrides.js).
// Ordered like the Paddock Pass, the same price, good for one race weekend; BONO opens it too.
export { RIDE_PASS } from './fourseasons.js';
import { RIDE_PASS as RP, ridePassValid, ridePassExpired } from './fourseasons.js';
export function hasRidePass(owns) { return promoOn() || ridePassValid(owns); }
export function ridePassRefusal(owns) {
  if (ridePassExpired(owns)) return `🎫 This Driver Ride Pass was for Race Weekend ${passWeekend(RP)}, and it is Race Weekend ${weekendNow()} now. Order this weekend's pass in the 📦 Orders app on your phone and pick it up at the Four Seasons mail room.`;
  return '🎫 Only Driver Ride Pass holders can ride with the drivers. Order a Driver Ride Pass in the 📦 Orders app on your phone (300 🪙) and pick it up at the Four Seasons mail room.';
}
