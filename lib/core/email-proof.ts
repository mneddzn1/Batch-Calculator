const HOUR = 3600;

/**
 * Did this login start with a link from an email, less than an hour ago? Then the person has just shown
 * that the account is theirs, and may choose a new password without the old one, which they forgot.
 * `amr` is the part of the login that says how it started. Supabase signs it, so nobody can make it up.
 */
export function provedByEmail(amr: unknown, now = Date.now() / 1000): boolean {
  return Array.isArray(amr) && amr.some((how) => ['otp', 'recovery', 'magiclink'].includes(how?.method)
    && typeof how.timestamp === 'number' && now - how.timestamp < HOUR);
}
