import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

function isPublicPath(path: string) {
  return (
    path === "/" ||
    path.startsWith("/login") ||
    path.startsWith("/signup") ||
    path.startsWith("/join") ||
    path.startsWith("/store") ||
    path.startsWith("/staff-login") ||
    path.startsWith("/about") ||
    path.startsWith("/support") ||
    path.startsWith("/privacy") ||
    path.startsWith("/terms") ||
    path === "/sw.js" ||
    path === "/manifest.webmanifest"
  );
}

export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Public pages: no Supabase call — fastest, no auth edge failure surface
  if (isPublicPath(path) || path.startsWith("/api/")) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({
    request,
  });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    return supabaseResponse;
  }

  try {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/login";
      return NextResponse.redirect(redirectUrl);
    }
  } catch {
    // If auth check fails, still let the request through rather than hard-fail the browser
    return supabaseResponse;
  }

  return supabaseResponse;
}
