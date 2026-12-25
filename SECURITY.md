# Security

No website can promise to be impossible to hack. These are the walls BATCH has, and how each one is tested.

| Threat | What stops it | Tested in |
|--------|---------------|-----------|
| SQL injection | Values are never joined into SQL. Every input is checked by type first. | `tests/security.test.ts` |
| Reading other people's data | Row level security in the database itself, so even a bug in the app cannot leak it | `tests/db/rls.sql`, `tests/db/rls_sharing.sql` |
| Stolen emails and passwords | They live in Supabase's own area, which the app cannot read. Passwords are stored as bcrypt hashes. | `tests/db/rls.sql` |
| Password guessing | 10 tries per email and 30 per address every 10 minutes | by hand |
| Zip, XML, Excel and PDF bombs | Files are opened in the uploader's own browser and never reach the server. Every step also has a size limit. | `tests/security.test.ts` |
| Harmful scripts (XSS) | React shows text as text. A strict content policy blocks any script that is not ours. | by hand |
| Stolen logins | The login cookie is hidden from scripts and only sent over HTTPS | by hand |
| Fake requests from other sites (CSRF) | The API refuses any change that did not start on this site. The check is inside the API itself, so no address gets around it. | `tests/access.test.ts`, `tests/structure.test.ts` |
| Taking over an account on a computer that was left unlocked | A new password needs the current one, or a link from an email that is less than an hour old. People who only use Google always need the link. | `tests/access.test.ts` |
| Fake links in emails | The address comes from Vercel, never from the request | code review |
| Flooding someone's inbox with the "send again" button | 5 emails an hour to one address, 10 an hour per visitor, and Supabase allows one a minute. | `app/auth/actions.ts` |
| Finding out who has an account | Login, sign-up and email forms give the same answer, after the same waiting time, whether or not an address has an account. Failed emails are only written in the server log. | by hand |
| Look-alike usernames (Unicode) | Only `a-z`, `0-9` and `_`, checked in the app and again in the database | `tests/security.test.ts` |
| Faked visitor address | Read from the one header Vercel always overwrites | code review |
| Signing up someone else for the newsletter | Only a logged-in account can subscribe, only with its own confirmed email, and it can leave with one press. Nobody can read the list. **This needs "Confirm email" to be on in Supabase.** | `tests/db/rls_newsletter.sql` |
| Unwanted messages | 30 a day per sender, and anyone can block a sender. A block follows the account, not the username. | `tests/db/rls_newsletter.sql` |
| Trying confirmation links or password changes again and again | 20 links per address every 10 minutes, 5 password changes an hour | by hand |
| Filling the database, or keeping it busy | Limits per account in the database, and per minute in the app. Lists longer than 60 are refused before any work is done. Nothing here can cost money: the app calls no paid service. | `tests/db/rls_sharing.sql`, `tests/db/rls_limits.sql` |

## Rules for anyone changing this code

- Never put the Supabase secret key in this project. It is not needed.
- Every new table needs `enable row level security`, a policy, and a test.
- Check every input in `lib/input/validate.ts` before it reaches the database.
- Run `npm audit` and `npm test` before every release.

## Known limits

- The app's own per-minute counters are kept per server, so they are a brake and not an exact limit.
- A very large attack (DDoS) is handled by Vercel, not by this code. Two settings in the Vercel firewall help: **Bot Protection** on Challenge, which stops scripts, and one rate limit rule for all requests, 600 a minute from one address, also on Challenge.
- An attacker who controls many real browsers at many addresses can still use up the free allowance. Vercel then pauses the site. It never sends a bill.

Found a problem? Please report it privately to the owner, not in a public issue.
