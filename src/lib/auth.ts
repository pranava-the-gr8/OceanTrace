import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { profiles, type Profile } from "@/db/schema";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
  type UserRole,
} from "./session";
import { createSupabaseServerClient } from "./supabase/server";
import { ensureSeeded } from "./seed";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  organization: string | null;
}

function profileToAuthUser(p: Profile): AuthUser {
  return {
    id: p.id,
    email: p.email,
    fullName: p.fullName,
    role: p.role,
    organization: p.organization,
  };
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  await ensureSeeded();

  // 1. Check signed OceanTrace session cookie first
  const cookieStore = await cookies();
  const rawCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawCookie) {
    const payload = await verifySessionToken(rawCookie);
    if (payload) {
      const existing = await db
        .select()
        .from(profiles)
        .where(eq(profiles.id, payload.userId))
        .limit(1);
      if (existing[0]) {
        return profileToAuthUser(existing[0]);
      }
    }
  }

  // 2. Check Supabase Auth session if configured
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user && user.email) {
      const existing = await db
        .select()
        .from(profiles)
        .where(eq(profiles.email, user.email.toLowerCase()))
        .limit(1);

      if (existing[0]) {
        return profileToAuthUser(existing[0]);
      }

      // Auto-provision profile row if trigger hasn't synced yet
      const fullName =
        (user.user_metadata?.full_name as string | undefined) ||
        (user.user_metadata?.name as string | undefined) ||
        user.email.split("@")[0];

      const [inserted] = await db
        .insert(profiles)
        .values({
          id: user.id,
          email: user.email.toLowerCase(),
          fullName,
          role: "user",
        })
        .onConflictDoNothing()
        .returning();

      if (inserted) {
        return profileToAuthUser(inserted);
      }
    }
  }

  return null;
}

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<{ user: AuthUser | null; authorized: boolean }> {
  const user = await getCurrentUser();
  if (!user) {
    return { user: null, authorized: false };
  }
  return {
    user,
    authorized: allowedRoles.includes(user.role),
  };
}
