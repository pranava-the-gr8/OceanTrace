import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/session";

const AUTH_REQUIRED_PREFIXES = [
  "/dashboard",
  "/upload-image",
  "/upload-lab-report",
  "/admin",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const needsAuth = AUTH_REQUIRED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );

  if (!needsAuth) {
    return NextResponse.next();
  }

  // 1. Check signed OceanTrace session cookie
  const rawCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(rawCookie);

  if (session) {
    if (
      (pathname === "/admin" || pathname.startsWith("/admin/")) &&
      session.role !== "admin" &&
      session.role !== "lab_verifier"
    ) {
      return NextResponse.redirect(new URL("/dashboard?denied=admin", request.url));
    }
    return NextResponse.next();
  }

  // 2. Check Supabase Auth session if configured
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (
    supabaseUrl &&
    supabaseAnon &&
    supabaseUrl.startsWith("http") &&
    !supabaseUrl.includes("your-project-ref.supabase.co") &&
    supabaseAnon !== "your-supabase-anon-public-key"
  ) {
    const response = NextResponse.next({ request });
    const supabase = createServerClient(supabaseUrl, supabaseAnon, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          });
        },
      },
    });
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      return response;
    }
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/upload-image/:path*",
    "/upload-lab-report/:path*",
    "/admin/:path*",
  ],
};
