import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { loginSchema, jsonError } from "@/lib/validation";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  verifyPassword,
} from "@/lib/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { ensureSeeded } from "@/lib/seed";

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(`login:${getClientIp(req)}`, 20, 60_000);
    if (!rl.allowed) {
      return jsonError(
        `Too many login attempts. Try again in ${rl.resetInSeconds}s.`,
        429
      );
    }

    await ensureSeeded();

    const body = await req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid credentials",
        400,
        parsed.error.flatten()
      );
    }

    const email = parsed.data.email.toLowerCase();

    // Try Supabase Auth sign-in first when configured
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password: parsed.data.password,
      });

      if (!error && data.user) {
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

        const res = NextResponse.json({
          user: {
            id: profile.id,
            email: profile.email,
            fullName: profile.fullName,
            role: profile.role,
            organization: profile.organization,
          },
        });
        res.cookies.set(SESSION_COOKIE_NAME, token, {
          httpOnly: true,
          sameSite: "lax",
          secure: process.env.NODE_ENV === "production",
          path: "/",
          maxAge: 60 * 60 * 24 * 7,
        });
        return res;
      }
    }

    // Local PostgreSQL profile authentication
    const [profile] = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, email))
      .limit(1);

    if (!profile) {
      return jsonError("Invalid email or password.", 401);
    }

    const valid = await verifyPassword(
      parsed.data.password,
      profile.passwordHash
    );
    if (!valid) {
      return jsonError("Invalid email or password.", 401);
    }

    const token = await createSessionToken({
      userId: profile.id,
      email: profile.email,
      fullName: profile.fullName,
      role: profile.role,
    });

    const response = NextResponse.json({
      user: {
        id: profile.id,
        email: profile.email,
        fullName: profile.fullName,
        role: profile.role,
        organization: profile.organization,
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error("Login error:", err);
    return jsonError("Internal server error during login.", 500);
  }
}
