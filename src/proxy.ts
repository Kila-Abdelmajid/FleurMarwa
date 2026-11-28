// proxy.ts (في جذر المشروع، أو src/proxy.ts)
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const ADMIN_PREFIXES = [
  '/Dashboard',
  '/productsManagement',
  '/ordersManagement',
  '/categoriesManagement',
  '/messagesManagement',
  '/usersManagement',
  '/clientReviewsManagement',
  '/profileManagement',
];

const USER_AUTH_PREFIXES = ['/profile'];

const PUBLIC_OR_CLIENT_PREFIXES = ['/', '/categories', '/product'];

function getJwtKey(): Uint8Array | null {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) return null;
  return new TextEncoder().encode(secret);
}

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get('session')?.value;

  const isAdminRoute = matchesPrefix(pathname, ADMIN_PREFIXES);
  const isUserAuthRoute = matchesPrefix(pathname, USER_AUTH_PREFIXES);
  const isClientStorefrontRoute =
    pathname === '/' ||
    matchesPrefix(
      pathname,
      PUBLIC_OR_CLIENT_PREFIXES.filter((p) => p !== '/')
    );

  // Ila kayn token w admin connecté، ma y-kounch 3ndou accès l ay route machi dyal admin
  if (token) {
    const key = getJwtKey();
    if (!key) {
      return NextResponse.redirect(new URL('/login', request.url));
    }

    try {
      const { payload } = await jwtVerify(token, key);
      if (payload.role === 'admin' && !isAdminRoute) {
        return NextResponse.redirect(new URL('/Dashboard', request.url));
      }
    } catch {
      if (isAdminRoute || isUserAuthRoute) {
        const loginUrl = new URL('/login', request.url);
        loginUrl.searchParams.set('callbackUrl', pathname);
        return NextResponse.redirect(loginUrl);
      }
      return NextResponse.next();
    }
  }

  // Pages public/client (/, /categories/[slug], /product/[id]) ma kay-bghi-wch login l user 3adi
  if (!isAdminRoute && !isUserAuthRoute && isClientStorefrontRoute) {
    return NextResponse.next();
  }

  // Pages dyal admin w /profile khasshom session token
  if (isAdminRoute || isUserAuthRoute) {
    if (!token) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }

    const key = getJwtKey();
    if (!key) {
      return NextResponse.redirect(new URL('/login', request.url));
    }

    try {
      const { payload } = await jwtVerify(token, key);
      if (isAdminRoute && payload.role !== 'admin') {
        return NextResponse.redirect(new URL('/', request.url));
      }
      return NextResponse.next();
    } catch {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/Dashboard/:path*',
    '/productsManagement/:path*',
    '/ordersManagement/:path*',
    '/categoriesManagement/:path*',
    '/messagesManagement/:path*',
    '/usersManagement/:path*',
    '/clientReviewsManagement/:path*',
    '/profileManagement/:path*',
    '/profile/:path*',
    '/categories/:path*',
    '/product/:path*',
  ],
};