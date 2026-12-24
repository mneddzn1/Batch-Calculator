# BATCH

A web app for people who make and sell drinks in small batches. Enter what goes into one bottle, how the shop sells it, and your selling price. BATCH tells you what to buy, what each bottle really costs, and what you earn.

**Try it without an account:** open the calculator and press **Use demo data**.

## What it does

- **Shopping list** in whole packs, rounded up so you never run short, with what is left over
- **Cost, profit and margin** per bottle, profit for the batch, and how many bottles earn back the shop trip
- **Suggested price** for the margin you want, and **other costs** such as gas, delivery and your work
- **Upload a recipe** from Excel, Word, PDF, CSV or text, and download it again
- **Every currency:** change it at any time and all prices convert at the latest daily rate
- **Accounts** with email and password, or Google
- **Saved recipes**, a **price book**, and **batch history** with real sales
- **Stock:** leftovers from one batch come off the next shopping list
- **Sharing** recipes by username with a short **message**, and **notifications** for price changes and sales
- **Newsletter** for accounts with a confirmed email, and a contact section (its phone number and social links are demo ones, change them in `lib/contact.ts`)
- **English and Arabic**, right to left
- **Light and dark theme**, with a button at the top
- **Privacy policy** at `/privacy`, in both languages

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

How it is protected: see [SECURITY.md](SECURITY.md).

| Folder | What is in it |
|--------|---------------|
| `app/` | Pages, and the back end in `app/api/` and `app/auth/` |
| `components/` | The calculator and the other interface parts |
| `lib/calc.js` | All the math, the same file as version 1 plus profit |
| `lib/validate.ts` | The server's checks on everything the browser sends |
| `lib/import/` | Reads uploaded recipe files, and the estimated prices |
| `lib/i18n.ts` | Every text on the site, in English and Arabic |
| `lib/motion/` | The light and the movement, see below |
| `lib/price-alerts.ts` | Works out what a price change does to each recipe |
| `lib/demo.ts` | The demo drinks |
| `lib/currency.ts`, `lib/rates.ts` | Currencies and daily exchange rates |
| `skills/` | The AI skill used for the design |
| `supabase/migrations/` | The database structure |
| `tests/` | Automated tests |

### Database

- `recipes` has many `recipe_items`. Saving both happens in one transaction (`save_recipe`).
- `ingredient_prices` is each user's price book, one row per item.
- `batches` keeps the numbers as they were on the day, so later price changes do not rewrite history.

- `stock_items` is what is left over. `log_batch` and `delete_batch` keep it in step with the history.
- `profiles` holds usernames. `recipe_shares` holds a copy of each shared recipe, and `notifications` tells people about them.
- `newsletter_subscribers` holds newsletter emails. Nobody can read it through the site or the API. See it in Supabase under Table Editor.

### Light and dark theme

The site is light until a visitor presses the button at the top. The choice is kept for a year in a cookie called `theme`. The server reads it and writes `data-theme` into the page, so the page never flashes in the wrong colours.

| File | What is in it |
|------|---------------|
| `app/globals.css` | The layout, and the light colours at the top |
| `app/dark.css` | The dark colours, under the same names |
| `app/light.css` | The colours of the lamps in the light theme |
| `app/motion.css` | How everything moves, the same in both themes |
| `lib/motion/`, `components/Motion.tsx` | When it moves, and the light that follows the mouse |
| `components/ThemeButton.tsx` | The button |
| `lib/theme.ts`, `lib/theme-names.ts` | Reads the cookie, and the colour of the browser's bar on phones |

To change a colour, change its variable, for example `--accent`, once in `globals.css` for light and once in `dark.css` for dark. If you change the colour of the top bar, change `THEME_COLOR` in `lib/theme-names.ts` too. Visitors who ask their device for less motion get both themes without movement.

### Main API routes

| Route | Methods |
|-------|---------|
| `/api/recipes` | GET, POST |
| `/api/recipes/[id]` | GET, DELETE |
| `/api/prices`, `/api/prices/[id]` | GET, POST, DELETE |
| `/api/batches`, `/api/batches/[id]` | POST, PATCH (bottles sold), DELETE |
| `/api/stock`, `/api/stock/[id]` | POST, DELETE |
| `/api/shares`, `/api/shares/[id]` | GET, POST |
| `/api/notifications`, `/api/notifications/[id]` | GET, PATCH, POST, DELETE |
| `/api/blocks`, `/api/blocks/[id]` | POST (block a sender), DELETE (unblock) |

## Run it on your computer

You need Node 22.18 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the two Supabase values
npm run dev                  # http://localhost:3000
npm test
```

The calculator also works without the Supabase values. Only accounts need them.

To set up the database, run the files in `supabase/migrations/` in order, in the Supabase SQL Editor.
To check the security rules, run `tests/rls.sql`, `tests/rls_sharing.sql` and `tests/rls_newsletter.sql` there. They undo everything they do.

## Switch on Google sign-in

The button appears by itself once Google is enabled in Supabase.

1. In Google Cloud Console, create an OAuth client of type "Web application".
2. Add this redirect URI: `https://<your-project>.supabase.co/auth/v1/callback`
3. In Supabase, open Authentication > Sign In / Providers > Google. Paste the client ID and secret, and save.
4. In Supabase, open Authentication > URL Configuration. Set the Site URL to the live address, and add `https://<live-address>/**` to the redirect URLs.

## Known limits

- Exchange rates are daily market rates from a free source, not what a bank or shop charges.
- Price alerts come from prices the user saves. There is no live feed of Egyptian shop prices.
- An uploaded recipe is only as good as the file. Estimated prices are marked, and should be replaced with real ones.
- Demo prices are rough Egyptian estimates, not live prices.
- Profit covers ingredients and packaging, plus whatever is typed under "Other costs".
