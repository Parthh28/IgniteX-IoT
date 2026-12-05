import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const DEMO_ADMIN_COOKIE = 'ignitex_demo_admin_session';
const DEFAULT_ADMIN_EMAIL = 'revaiotclub@gmail.com';

function getAdminEmail(): string {
  return process.env.ADMIN_EMAIL?.trim().toLowerCase() || DEFAULT_ADMIN_EMAIL;
}

export async function proxy(request: NextRequest) {
  // In local development only, allow the dev demo admin cookie
  if (
    process.env.NODE_ENV !== 'production' &&
    request.cookies.get(DEMO_ADMIN_COOKIE)?.value === 'active'
  ) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  try {
    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          response = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (user?.email && user.email.toLowerCase() === getAdminEmail()) {
      return response;
    }
  } catch {
    // Fall through to redirect
  }

  return NextResponse.redirect(new URL('/login', request.url));
}

export const config = {
  matcher: ['/admin', '/admin/:path*'],
};

