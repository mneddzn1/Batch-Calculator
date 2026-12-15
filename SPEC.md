# SPEC.md: Batch Calculator

## Goal
A one-page web tool for a small-batch drink maker. The user enters the number of bottles, the bottle size in ml (default 500), what goes into one bottle (ingredients and packaging), and optionally how the shop sells each item (pack size and pack price). The page shows:
- the exact amount needed for the batch,
- what to buy (whole packs, or a rounded-up amount if no pack size is given) and what is left over,
- the money spent at the shop and the cost per bottle.

## Constraints
- **One page, no build step:** `index.html` + `calc.js`, opened directly in a browser or served as static files. No frameworks, no npm install.
- **No accounts, no server:** everything the user types is saved automatically in the browser (localStorage) and loads again on the next visit.
- **Starts with an example list:** generic ingredient rows with blank amounts, plus bottle, lid and label pre-filled with 1 per bottle.
- **Math lives in `calc.js`** so it can be tested without a browser.
- **Never buy too little:** all rounding goes up.
  - Packs: `ceil(needed / pack size)`; leftover = packs × pack size − needed.
  - No pack size (in g or ml): up to 1 → step 0.1, up to 10 → 1, up to 100 → 5, up to 1000 → 50, above → 100; 1000 or more shows as kg / L. Pieces round up to a whole number.
- **Costs:** spend = packs × pack price. Cost per bottle = (amount actually used ÷ pack size × pack price), summed over priced items, ÷ bottles. Money is rounded to 2 decimals. Items without a price are left out and the page says so.
- **Bottle size:** amounts are typed per bottle, so the bottle size changes the total liquid shown, not the ingredient totals.
- **Input rules:** bottles must be a whole number of 1 or more; bottle size must be more than 0 ml; extra % is 0 to 100; amounts and prices must be 0 or more; pack size must be more than 0; pack unit must match the item's kind (weight, volume or pieces). Rows with no name or no amount are skipped. Bad input shows a clear message instead of wrong numbers.
- Works on a phone screen (rows stack into cards).

## Verify
1. **Automated tests:** run `node --test` in the project folder (Node 18 or newer). All tests in `calc.test.js` must pass. They cover unit conversion, batch totals, extra %, rounding up, exact values staying exact, kg/L display, whole pieces, packs and leftovers, costs and cost per bottle, skipping blank rows and rejecting bad input.
2. **Manual check in the browser** (open `index.html`):
   - At start: ingredient amounts are blank; Bottle, Lid and Label show 105 pcs (100 bottles + 5%).
   - Active ingredient 1 = 6 g, pack 250 g at 200 → You need 630 g, Buy 3 × 250 g, 120 g left over, Cost 600.
   - Lid pack 50 pcs at 75 → Buy 3 × 50 pcs, Cost 225. Spend at the shop 825, Cost per bottle 6.62.
   - Flavor in ml with pack unit kg → error message "pack unit (kg) does not match…".
   - Bottles = 0 → error message, no results.
   - Bottle size 330 ml with 100 bottles → Total liquid 33 L.
   - Reload the page → everything typed is still there. "Start over" → it's gone.
   - "Copy shopping list" and paste somewhere → the list with packs and costs appears.
   - Narrow the window to phone size → rows stack and nothing overflows.
