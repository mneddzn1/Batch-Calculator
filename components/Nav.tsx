import Link from 'next/link';
import { logOut } from '@/app/auth/actions';

export function Nav({ signedIn }: { signedIn: boolean }) {
  return (
    <nav aria-label="Main">
      <Link href="/" className="logo serif">BATCH<span>.</span></Link>
      <div className="links">
        <Link href="/#inputs" className="mono hide-sm">Calculator</Link>
        {signedIn ? (
          <>
            <Link href="/recipes" className="mono">Recipes</Link>
            <Link href="/prices" className="mono">Prices</Link>
            <Link href="/history" className="mono">History</Link>
            <form action={logOut}><button type="submit" className="link mono">Log out</button></form>
          </>
        ) : (
          <>
            <Link href="/login" className="mono">Log in</Link>
            <Link href="/signup" className="btn primary nav-btn">Sign up</Link>
          </>
        )}
      </div>
    </nav>
  );
}
