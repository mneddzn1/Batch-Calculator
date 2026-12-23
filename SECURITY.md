# Security

No website can promise to be impossible to hack. These are the walls BATCH has, and how each one is tested.

| Threat | What stops it | Tested in |
|--------|---------------|-----------|
| SQL injection | Values are never joined into SQL. Every input is checked by type first. | `tests/security.test.ts` |
| Reading other people's data | Row level security in the database itself, so even a bug in the app cannot leak it | `tests/rls.sql`, `tests/rls_sharing.sql` |
| Stolen emails and passwords | They live in Supabase's own area, which the app cannot read. Passwords are stored as bcrypt hashes. | `tests/rls.sql` |
| Password guessing | 10 tries per email and 30 per address every 10 minutes | by hand |
| Zip, XML, Excel and PDF bombs | Files are opened in the uploader's own browser and never reach the server. Every step also has a size limit. | `tests/security.test.ts` |
| Harmful scripts (XSS) | React shows text as text. A strict content policy blocks any script that is not ours. | by hand |
| Stolen logins | The login cookie is hidden from scripts and only sent over HTTPS | by hand |
| Fake requests from other sites (CSRF) | The API refuses any request that did not come from this site | by hand |
| Fake links in emails | The address comes from Vercel, never from the request | code review |
| Flooding someone's inbox with the "send again" button | 5 emails an hour to one address, 10 an hour per visitor, and Supabase allows one a minute. The answer is the same whether or not the address has an account. | `app/auth/actions.ts` |
| Stolen or spammed newsletter list | The list cannot be read, only added to. The answer is the same for new and known emails. 5 tries per address every 10 minutes, 300 new emails an hour for the whole site, and a hidden box that catches robots. | `tests/rls_newsletter.sql`, `tests/security.test.ts` |
| Filling the database or running up costs | Limits per account in the database, per minute in the app, and 20 AI imports a day | `tests/rls_sharing.sql` |

## Rules for anyone changing this code

- Never put the Supabase secret key in this project. It is not needed.
- Every new table needs `enable row level security`, a policy, and a test.
- Check every input in `lib/validate.ts` before it reaches the database.
- Run `npm audit` and `npm test` before every release.

## Known limits

- The app's own per-minute counters are kept per server, so they are a brake and not an exact limit.
- Newsletter emails are not confirmed yet, because the project has no email service. Send a confirmation email before the first newsletter, so nobody is signed up by someone else.
- A very large attack (DDoS) is handled by Vercel, not by this code. A rate limit rule in the Vercel firewall is recommended.

Found a problem? Please report it privately to the owner, not in a public issue.
