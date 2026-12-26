# BATCH

A web app for people who make and sell drinks in small batches. Enter what goes into one bottle, how the shop sells it, and your selling price. BATCH tells you what to buy, what each bottle really costs, and what you earn.

**Created and owned by Mostafa Elnagar.** All rights reserved: please do not copy the code, the design or the idea. See [LICENSE](LICENSE).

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
- **Newsletter** for accounts with a confirmed email, and a contact section (its phone number and social links are demo ones, change them in `lib/output/contact.ts`)
- **English and Arabic**, right to left
- **Light and dark theme**, with a button at the top
- **Your data is yours:** the Account page has **Download my data** (one JSON file) and **Delete my account**, which works at once and cannot be undone
- **Privacy policy** at `/privacy` and **terms of use** at `/terms`, in both languages. People agree to the terms when they create an account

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
| `lib/input/` | What comes in: requests, logins, uploaded files, the database connection, daily exchange rates, and the checks on all of it (`validate.ts`) |
| `lib/core/` | The thinking: all the math (`calc.js`), currencies, price alerts, the demo drinks. It depends on nothing else |
| `lib/output/` | What goes out: every text in English and Arabic (`i18n.ts`), number formats, exports, the movement (`motion/`) |
| `skills/` | The AI skill used for the design |
| `supabase/migrations/` | The database structure |
| `tests/` | Automated tests, the ones for the database security are in `tests/db/` |
| `.github/workflows/ci.yml` | Runs all of it on every pull request: secrets, types, tests, build, database security |
| `CLAUDE.md`, `.claude/` | The rules and the hooks for working on this project with Claude |

`tests/structure.test.ts` keeps `lib/` in order: input and output may use core, never each other.

### Database

- `recipes` has many `recipe_items`. Saving both happens in one transaction (`save_recipe`).
- `ingredient_prices` is each user's price book, one row per item.
- `batches` keeps the numbers as they were on the day, so later price changes do not rewrite history.

- `stock_items` is what is left over. `log_batch` and `delete_batch` keep it in step with the history.
- `profiles` holds usernames. `recipe_shares` holds a copy of each shared recipe, and `notifications` tells people about them.
- `newsletter_subscribers` holds newsletter emails. Nobody can read the list through the site or the API. See [Sending a newsletter](#sending-a-newsletter).
- `delete_my_account` deletes the account of the person who calls it, and everything saved in it. People who got a recipe from that account keep their copy.

### Light and dark theme

The site is dark until a visitor presses the button at the top. The choice is kept for a year in a cookie called `theme`. The server reads it and writes `data-theme` into the page, so the page never flashes in the wrong colours.

| File | What is in it |
|------|---------------|
| `app/shell.css` | The dock and the menu |
| `app/landing.css` | The landing page |
| `app/globals.css` | The layout, and the light colours at the top |
| `app/dark.css` | The dark colours, under the same names |
| `app/motion.css` | The light and glow of the dark theme, and the movement both themes share |
| `lib/output/motion/`, `components/Motion.tsx` | When it moves, and the light that follows the mouse in the dark theme |
| `lib/output/motion/ride.ts`, `components/Ride.tsx` | The long sentence on the landing page. It runs sideways on a computer. On a phone every row is one huge word and you scroll down (`ride-phone.ts`). The glowing line is the same on both (`curve.ts`). Its words are in `lib/output/i18n.ts` under `ride` |
| `components/ThemeButton.tsx` | The button |
| `lib/input/theme.ts`, `lib/core/theme-names.ts` | Reads the cookie, and the colour of the browser's bar on phones |

To change a colour, change its variable, for example `--accent`, once in `globals.css` for light and once in `dark.css` for dark. If you change the colour of the top bar, change `THEME_COLOR` in `lib/core/theme-names.ts` too. Visitors who ask their device for less motion get both themes without movement.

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

To set up the database, run the files in `supabase/migrations/` in order, in the Supabase SQL Editor:

1. `20261223000000_init.sql`
2. `20261223030000_stock_sales_sharing.sql`
3. `20261223060000_newsletter_messages.sql`
4. `20261223120000_newsletter_accounts_blocks.sql`
5. `20261224000000_delete_account.sql` (needed for **Delete my account**)
6. `20261225170000_list_limits.sql`

Then switch on **Require current password when updating** in Authentication > Sign In / Providers > Email. The site already asks for the current password. With this on, Supabase asks for it too.

To check the security rules, run `tests/db/rls.sql`, `tests/db/rls_sharing.sql`, `tests/db/rls_newsletter.sql`, `tests/db/rls_delete.sql` and `tests/db/rls_limits.sql` there. They undo everything they do.

## The emails

The two emails people get, "confirm your email" and "reset your password", are in `supabase/templates/`, in English and Arabic. Supabase sends them, so after a change here, paste them again: Authentication > Emails > Templates, the `.subject.txt` into **Subject** and the `.html` into **Body**. The reset email recognises Arabic by the address of the site, so change it there too if the site moves. The links go to our own site and not to Supabase, and there are no pictures, which helps the emails stay out of spam.

## Switch on Google sign-in

The button appears by itself once Google is enabled in Supabase.

1. In Google Cloud Console, create an OAuth client of type "Web application".
2. Add this redirect URI: `https://<your-project>.supabase.co/auth/v1/callback`
3. In Supabase, open Authentication > Sign In / Providers > Google. Paste the client ID and secret, and save.
4. In Supabase, open Authentication > URL Configuration. Set the Site URL to the live address, and add `https://<live-address>/**` to the redirect URLs.

With only these steps, Google shows the Supabase address when people sign in. To show the address of the site instead:

1. In the same OAuth client in Google Cloud, also add this redirect URI: `https://<site>/auth/google`, for example `https://cr8-two.vercel.app/auth/google`. It must match letter by letter.
2. In Vercel, open Settings > Environment Variables, add `GOOGLE_CLIENT_ID` with the client ID from Google, for Production only, and deploy again.

The client ID is not a secret, and the app never needs the client secret. It must be the same client ID as in Supabase. Without `GOOGLE_CLIENT_ID`, sign-in goes through Supabase as before.

## Sending a newsletter

The site collects subscribers but does not send the newsletter. You send it by hand:

1. In Supabase, open Table Editor > `newsletter_subscribers`. It shows each `email` and `lang` (`en` or `ar`).
2. Filter by `lang`, select the rows and export them as CSV. Do this again before every newsletter, so people who left are not in it.
3. In the support Gmail, write one email per language. Put every address in **BCC**, never in To or CC, so subscribers cannot see each other.
4. End every email with how to leave: press Unsubscribe on the [Account page](https://cr8-two.vercel.app/account), or reply to the email. If someone replies, delete their row in the table.

A normal Gmail account can send to about [500 people a day](https://support.google.com/mail/answer/22839). Above that, Gmail stops sending for up to 24 hours. If the same Gmail also sends the login emails, those stop too, so stay well below the limit.

## Known limits

- Exchange rates are daily market rates from a free source, not what a bank or shop charges.
- Price alerts come from prices the user saves. There is no live feed of Egyptian shop prices.
- An uploaded recipe is only as good as the file. Estimated prices are marked, and should be replaced with real ones.
- Demo prices are rough Egyptian estimates, not live prices.
- Profit covers ingredients and packaging, plus whatever is typed under "Other costs".
