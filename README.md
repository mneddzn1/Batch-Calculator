# BATCH

A web app for people who make and sell drinks in small batches. Enter what goes into one bottle, how the shop sells it, and your selling price. BATCH tells you what to buy, what each bottle really costs, and what you earn.

**Try it without an account:** open the calculator and press **Use demo data**.

## What it does

- **Shopping list** in whole packs, rounded up so you never run short, with what is left over
- **Cost, profit and margin** per bottle, profit for the batch, and how many bottles earn back the shop trip
- **Accounts** with email and password
- **Saved recipes**, a **price book** you can fill recipes from, and **batch history**

## How it is built

| Part | Choice | Why |
|------|--------|-----|
| Framework | Next.js (App Router), React, TypeScript | Pages and back end in one project |
| Database | Supabase (Postgres) | Real relational database, plus login |
| Hosting | Vercel | Deploys every push to GitHub |

```
Browser  ->  Next.js pages and /api routes  ->  Supabase (Postgres)
             check input, recalculate           row level security: only your own rows
```

| Folder | What is in it |
|--------|---------------|
| `app/` | Pages, and the back end in `app/api/` and `app/auth/` |
| `components/` | The calculator and the other interface parts |
| `lib/calc.js` | All the math, the same file as version 1 plus profit |
| `lib/validate.ts` | The server's checks on everything the browser sends |
| `lib/demo.ts` | The demo drinks |
| `supabase/migrations/` | The database structure |
| `tests/` | Automated tests |

### Database

- `recipes` has many `recipe_items`. Saving both happens in one transaction (`save_recipe`).
- `ingredient_prices` is each user's price book, one row per item.
- `batches` keeps the numbers as they were on the day, so later price changes do not rewrite history.

### Main API routes

| Route | Methods |
|-------|---------|
| `/api/recipes` | GET, POST |
| `/api/recipes/[id]` | GET, DELETE |
| `/api/prices`, `/api/prices/[id]` | GET, POST, DELETE |
| `/api/batches`, `/api/batches/[id]` | GET, POST, DELETE |

## Run it on your computer

You need Node 22.18 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the two Supabase values
npm run dev                  # http://localhost:3000
npm test
```

The calculator also works without the Supabase values. Only accounts need them.

To check the security rules, paste `tests/rls.sql` into the Supabase SQL Editor. It undoes everything it does.

## Known limits

- Demo prices are rough Egyptian estimates, not live prices.
- Profit covers ingredients and packaging only, not rent, electricity, delivery or time.
