// Runs before every page. Signed-out visitors can open only the public pages (as today);
// everything else sends them to login and back again afterwards. Also applies the
// redirects table (Admin > Redirects), so old WordPress addresses keep working.
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC = ['/', '/login', '/webinar-membership', '/register', '/forget-password', '/reset-password', '/faq', '/contact', '/terms', '/privacy', '/auto-login', '/set-password'];
const PUBLIC_PREFIX = ['/_next', '/assets', '/uploads/', '/samples/', '/favicon', '/api/auth/', '/api/redirects', '/api/contact', '/api/webhooks/', '/wp-json/'];

let cache: { at: number; map: Record<string, { to: string; code: number }> } = { at: 0, map: {} };

async function redirects(req: NextRequest) {
  if (Date.now() - cache.at < 30000) return cache.map;
  try {
    const r = await fetch(new URL('/api/redirects', req.url), { headers: { 'x-internal': '1' } });
    if (r.ok) cache = { at: Date.now(), map: await r.json() };
  } catch { /* keep old cache */ }
  return cache.map;
}

export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PUBLIC_PREFIX.some(p => pathname.startsWith(p))) return NextResponse.next();

  const map = await redirects(req);
  const hit = map[pathname.replace(/\/$/, '') || '/'];
  if (hit) return NextResponse.redirect(new URL(hit.to + search, req.url), hit.code === 302 ? 302 : 301);

  if (PUBLIC.includes(pathname)) return NextResponse.next();
  if (!req.cookies.get('gx_session')) {
    if (pathname.startsWith('/api/')) return NextResponse.json({ error: 'Please log in.' }, { status: 401 });
    const url = new URL('/login', req.url);
    url.searchParams.set('redirect_to', pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/((?!_next/static|_next/image|assets/).*)'] };
