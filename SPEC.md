# SPEC.md: Batch Calculator

## Goal
A one-page web tool for a small-batch drink maker. The user enters a number of 500 ml bottles and the amount of each ingredient per bottle. The page shows the exact total of each ingredient for the batch and a purchase-friendly amount to buy (rounded up).

## Constraints
- **One page, no build step:** `index.html` + `calc.js`, opened directly in a browser or served as static files. No frameworks, no npm install.
- **No real recipe in the repo:** the repository is public. Example ingredients are generic names with blank amounts. The user's real amounts stay on their device (browser localStorage only); nothing is sent over the network.
- **No secrets:** no API keys, passwords, `.env` files or personal data in the repo.
- **Math lives in `calc.js`** so it can be tested without a browser.
- **Rounding never goes down:** you can buy a little too much, never too little.
  - Steps (in g or ml): up to 1 → 0.1, up to 10 → 1, up to 100 → 5, up to 1000 → 50, above → 100. Amounts of 1000 or more show as kg / L.
- **Input rules:** bottles must be a whole number of 1 or more; overage is 0 to 100%; amounts must be 0 or more. Rows with no name or no amount are skipped. Bad input shows a clear message instead of wrong numbers.
- Works on a phone screen.

## Verify
1. **Automated tests:** run `node --test` in the project folder (Node 18 or newer). All tests in `calc.test.js` must pass. They cover unit conversion, batch totals, overage, rounding up, exact multiples staying exact, kg/L display, skipping blank rows and rejecting bad input.
2. **Manual check in the browser:**
   - Open `index.html`. The example rows show blank amounts and the list says "Type an amount per bottle…".
   - Set 100 bottles, 0% extra, Active ingredient 1 = 3 g → Exact 300 g, Buy 300 g.
   - Change extra to 5% → Exact 315 g, Buy 350 g.
   - Set bottles to 0 → an error message appears, no results.
   - Click "Save in this browser", reload → amounts are still there. Click "Reset" → amounts are gone.
   - Click "Copy shopping list" and paste somewhere → the list appears.
3. **Privacy check:** search the repo for any real recipe numbers or secrets before each commit; there should be none.
