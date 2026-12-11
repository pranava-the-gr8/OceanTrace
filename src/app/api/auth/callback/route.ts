import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { SESSION_COOKIE_NAME, createSessionToken } from "@/lib/session";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  if (code) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data.user?.email) {
        const email = data.user.email.toLowerCase();
        let [profile] = await db
          .select()
          .from(profiles)
          .where(eq(profiles.email, email))
          .limit(1);

        if (!profile) {
          [profile] = await db
            .insert(profiles)
            .values({
              id: data.user.id,
              email,
              fullName:
                (data.user.user_metadata?.full_name as string | undefined) ||
                (data.user.user_metadata?.name as string | undefined) ||
                email.split("@")[0],
              role: "user",
            })
            .returning();
        }

        const token = await createSessionToken({
          userId: profile.id,
          email: profile.email,
          fullName: profile.fullName,
          role: profile.role,
        });

        const redirectResponse = NextResponse.redirect(`${origin}${next}`);
        redirectResponse.cookies.set(SESSION_COOKIE_NAME, token, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 7,
        });
        return redirectResponse;
      }
    }
  }

  return NextResponse.redirect(`${origin}/login?error=oauth_callback_failed`);
}
