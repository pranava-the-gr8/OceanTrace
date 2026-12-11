import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles } from "@/db/schema";
import { signupSchema, jsonError } from "@/lib/validation";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  hashPassword,
} from "@/lib/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { ensureSeeded } from "@/lib/seed";

export async function POST(req: Request) {
  try {
    const rl = checkRateLimit(`signup:${getClientIp(req)}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonError(
        `Too many signup attempts. Try again in ${rl.resetInSeconds}s.`,
        429
      );
    }

    await ensureSeeded();

    const body = await req.json().catch(() => null);
    const parsed = signupSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message || "Invalid signup fields",
        400,
        parsed.error.flatten()
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await db
      .select()
      .from(profiles)
      .where(eq(profiles.email, email))
      .limit(1);

    if (existing[0]) {
      return jsonError("An account with this email already exists.", 409);
    }

    let userId: string | undefined;

    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: parsed.data.password,
        options: {
          data: {
            full_name: parsed.data.fullName,
          },
        },
      });
      if (error) {
        return jsonError(error.message, 400);
      }
      userId = data.user?.id;
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const [created] = await db
      .insert(profiles)
      .values({
        ...(userId ? { id: userId } : {}),
        email,
        fullName: parsed.data.fullName,
        organization: parsed.data.organization || null,
        role: "user",
        passwordHash,
      })
      .returning();

    const token = await createSessionToken({
      userId: created.id,
      email: created.email,
      fullName: created.fullName,
      role: created.role,
    });

    const response = NextResponse.json(
      {
        user: {
          id: created.id,
          email: created.email,
          fullName: created.fullName,
          role: created.role,
          organization: created.organization,
        },
      },
      { status: 201 }
    );

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error("Signup error:", err);
    return jsonError("Internal server error during signup.", 500);
  }
}
