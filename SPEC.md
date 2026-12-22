# SPEC: BATCH version 2

## Goal
Version 1 was a single HTML page that saved one list in one browser. Version 2 is a full application with a framework, a back end, accounts and a database, with the same idea and design.

## Rules that must stay true
- **The calculator works without an account.** An account only adds saving.
- **All math lives in `lib/calc.js`.** The page and the server use the same file.
- **Never buy too little.** All shopping amounts round up.
- **The server trusts nothing from the browser.** It checks every value and recalculates batches itself.
- **A user can only reach their own data.** The database enforces this with row level security.
- **Lists saved in version 1 still open.**

## The math
- Packs: `ceil(needed / pack size)`. Left over = packs × pack size − needed.
- Cost per bottle = (amount used ÷ pack size × pack price), added up, ÷ bottles.
- Profit per bottle = selling price − cost per bottle.
- Margin = profit per bottle ÷ selling price.
- Earn it back after = shop spend ÷ selling price, rounded up.

## How to check it
1. `npm test`, `npm run typecheck` and `npm run build` all pass.
2. `tests/rls.sql` ends with "all security checks passed".
3. By hand: press Use demo data, sign up, save the recipe, log the batch, then log in on another device and find both.
