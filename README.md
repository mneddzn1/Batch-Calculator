# Batch Calculator

A one-page tool for small-batch drink makers. Pick your bottle size, type what goes into one bottle and how the shop sells each item, choose how many bottles, and get:

- a shopping list in whole packs (with leftovers),
- the total you'll spend at the shop,
- the real cost per bottle.

**Use it:** open `index.html` in any browser, or visit the live link.
**No sign-up:** your list is saved automatically in your browser, so it is still there next time.
**Test it:** with Node 18+ installed, run `node --test` in this folder.

| File | What it is |
|------|------------|
| `index.html` | The calculator page |
| `calc.js` | The math (used by the page and the tests) |
| `calc.test.js` | Automated tests |
| `package.json` | Lets you run the tests with `npm test` too |
| `SPEC.md` | Goal, constraints and how to verify |
| `PRODUCT.md` | Who it's for, core loop, features, not-now, done-when |
