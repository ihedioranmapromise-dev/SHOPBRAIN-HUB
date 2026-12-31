import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Run on app routes only.
     * NEVER intercept service worker, manifest, or static assets —
     * that caused /sw.js → 307 /login and broken Log in on devices.
     */
    "/((?!_next/static|_next/image|favicon.ico|icon|sw\.js|manifest\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|js|css|map|txt|xml)$).*)",
  ],
};
