// The stock rule for the pay buttons that do not use the shared shop cart (the in-flight trolley, the Turbo
// Attacks packs, the shops and restaurants on the Icon of the Seas, the Rosso Racing Lounge dinner). main.js hands the
// supply chain in once; before it does, everything is in stock.
//   stockRefusal(item) -> null, or the words to say (out of stock, with the late ship and when it is back)
//   stockBought(item)  -> count one off the shelf after it is paid for
// item: { id, name, emoji, look, price } exactly as the shop cart's things (recipeOf in supplychain.js reads them).
export const stockRule = { supply: null };
export function stockRefusal(item) {
  const s = stockRule.supply;
  if (!s || !item || !(item.price > 0)) return null;
  try { return s.itemRefusal(item) || null; } catch (e) { return null; }
}
export function stockBought(item) {
  const s = stockRule.supply;
  if (s && item && item.price > 0) try { s.bought([item]); } catch (e) { /* the sale stands */ }
}
