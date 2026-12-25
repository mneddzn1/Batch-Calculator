# SPEC: BATCH version 2

## Goal
Version 1 was a single HTML page that saved one list in one browser. Version 2 is a full application with a framework, a back end, accounts and a database, with the same idea and design.

## Rules that must stay true
- **The calculator works without an account.** An account only adds saving.
- **All math lives in `lib/core/calc.js`.** The page and the server use the same file.
- **Never buy too little.** All shopping amounts round up.
- **The server trusts nothing from the browser.** It checks every value and recalculates batches itself.
- **A user can only reach their own data.** The database enforces this with row level security.
- **Lists saved in version 1 still open.**
- **Estimates are always marked.** A price the app guessed is never shown as the user's own.
- **Both languages say the same thing.** A test fails if a text is missing in one of them.

## The math
- Packs: `ceil(needed / pack size)`. Left over = packs × pack size − needed.
- Cost per bottle = (amount used ÷ pack size × pack price), added up, ÷ bottles.
- Profit per bottle = selling price − cost per bottle.
- Other costs are for the whole batch and are divided by the bottles.
- Real profit = bottles sold × price − cost per bottle × all bottles made.
- Stock after a batch = stock before + bought − used.
- Margin = profit per bottle ÷ selling price.
- Earn it back after = (shop spend + other costs) ÷ selling price, rounded up.

## How to check it
1. `npm run check` passes. CI runs the same on every pull request, and the database tests too.
2. `tests/db/rls.sql`, `tests/db/rls_sharing.sql`, `tests/db/rls_newsletter.sql`, `tests/db/rls_delete.sql` and `tests/db/rls_limits.sql` all end with "passed".
3. By hand: press Use demo data, sign up, save the recipe, log the batch, then log in on another device and find both.
