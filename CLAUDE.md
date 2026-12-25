# BATCH

A web app for people who make and sell drinks in small batches. It works out what to buy, what a bottle costs and what they earn. Next.js 16, React 19, TypeScript, Supabase, hosted on Vercel. Owner: Mostafa Elnagar. What it should do is in `PRODUCT.md`, how it is built in `SPEC.md`, how it is protected in `SECURITY.md`.

## Commands

| Command | What it does |
|---------|--------------|
| `npm run dev` | Starts the site on your computer |
| `npm run check` | Everything CI checks, except the database |
| `npm test` | The tests |
| `npm run secrets` | Looks for keys and `.env` files that must not be in the repository |
| `npm run test:db` | The database security tests, needs `DATABASE_URL` of an empty Postgres |

## Where things go

`lib/` has three folders, and `tests/structure.test.ts` fails if a file breaks these rules:

1. **`lib/input/`**: everything that comes in. Requests, logins, uploaded files, the database connection, exchange rates. Nothing is trusted until `validate.ts` has checked it.
2. **`lib/core/`**: the thinking. Math, currencies, price alerts, types. It imports nothing from the other two and no packages, so it is easy to test.
3. **`lib/output/`**: everything that goes out. Texts in both languages, number formats, exports, movement on the screen.

Input and output may use core. They never use each other. Pages (`app/`) and interface parts (`components/`) put the three together.

## Rules

- All math is in `lib/core/calc.js`. Never calculate a price or an amount anywhere else.
- Every text is in `lib/output/i18n.ts`, in English and in Arabic. The Arabic is written as Arabic, not translated word by word. Arabic runs from right to left: use `margin-inline-start`, not `margin-left`.
- Check every change in Arabic and English, dark and light, phone and computer.
- Everything the browser sends is checked in `lib/input/validate.ts`, and row level security in the database protects it again.
- Never change a migration that is live. Add a new one, and a test for it in `tests/db/`.
- No keys in the code. Settings come from environment variables, see `.env.example`.
- The site must stay free to run, and has no AI inside.
- Movement uses only `transform` and `opacity`, and stops for people who ask for less motion.

## Publishing

`main` is the live site, and GitHub only takes code into it that passed both CI jobs. So never push to `main` directly:

1. Push the commit to a new branch and open a pull request.
2. Wait until "Secrets, types, tests, build" and "Database security" are green.
3. Merge it with "Rebase and merge", which keeps the author of every commit, and delete the branch.

## Hooks and CI

- `.claude/hooks/guard.mjs` runs before a change: it protects `.env` files and live migrations.
- `.claude/hooks/check.mjs` runs after a change: it checks the types and runs the tests.
- `.github/workflows/ci.yml` runs on every pull request, and again on `main`: secrets, types, tests, build and database security.
