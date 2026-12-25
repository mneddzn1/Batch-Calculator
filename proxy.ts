import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { COOKIE_OPTIONS, supabaseConfig } from './lib/input/config';

/** Tells the browser what this site may load. Only scripts with this visit's secret number can run. */
function contentPolicy(nonce: string) {
  const dev = process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : '';
  return [
    "default-src 'none'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    "form-action 'self' https://*.supabase.co https://accounts.google.com",
    "frame-ancestors 'none'",
    "base-uri 'none'",
  ].join('; ');
}

// Runs before every page and API call: blocks requests from other sites, sets the
// security policy, and keeps people signed in.
export async function proxy(request: NextRequest) {
  const reads = ['GET', 'HEAD', 'OPTIONS'].includes(request.method);
  if (!reads && request.nextUrl.pathname.startsWith('/api/')) {
    // Browsers always say which site a change comes from. Refuse any site but ours.
    const origin = request.headers.get('origin');
    if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get('host')) {
      return NextResponse.json({ error: 'Not allowed', code: 'generic' }, { status: 403 });
    }
  }

  const policy = contentPolicy(btoa(crypto.randomUUID()));
  request.headers.set('Content-Security-Policy', policy); // Next.js adds the number to its own scripts
  let response = NextResponse.next({ request });
  const config = supabaseConfig();
  if (config) {
    const db = createServerClient(config.url, config.key, {
      cookieOptions: COOKIE_OPTIONS,
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list, headers) => {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of list) response.cookies.set(name, value, { ...options, ...COOKIE_OPTIONS });
          for (const [name, value] of Object.entries(headers ?? {})) response.headers.set(name, value);
        },
      },
    });
    await db.auth.getClaims();
  }
  response.headers.set('Content-Security-Policy', policy);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:png|jpg|svg|woff2?)$).*)'],
};
