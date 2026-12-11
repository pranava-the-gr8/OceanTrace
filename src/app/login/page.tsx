"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Waves, Globe, KeyRound, Shield, FlaskConical, User } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useToast } from "@/components/ToastProvider";

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const nextPath = searchParams.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const performLogin = async (targetEmail: string, targetPassword: string) => {
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Sign-in failed.");
        toast.error(data.error || "Sign-in failed.");
        return;
      }
      toast.success(`Welcome back, ${data.user.fullName}!`);
      router.push(nextPath);
      router.refresh();
    } catch {
      setErrorMsg("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void performLogin(email, password);
  };

  const handleGoogleOAuth = async () => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      toast.info(
        "Supabase Google OAuth credentials are not set in .env — signing in with Demo Researcher account instead."
      );
      await performLogin("researcher@oceantrace.org", "OceanTrace123!");
      return;
    }

    const redirectTo = `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(nextPath)}`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) {
      setErrorMsg(error.message);
      toast.error(error.message);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B2545] to-teal-600 text-white shadow">
            <Waves className="h-6 w-6" />
          </div>
          <h1 className="mt-3 text-2xl font-extrabold text-slate-900 dark:text-white">
            Sign in to OceanTrace
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Upload coastal imagery, submit microplastic lab reports, or verify samples.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogleOAuth}
          disabled={submitting}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
        >
          <Globe className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          Continue with Google OAuth
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          <span>or sign in with email</span>
          <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-500/30 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:bg-red-950/60 dark:text-red-300"
          >
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="researcher@oceantrace.org"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B2545] px-4 py-2.5 text-sm font-bold text-white shadow transition hover:bg-slate-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            <KeyRound className="h-4 w-4" />
            {submitting ? "Signing in..." : "Sign In"}
          </button>
        </form>

        {/* Quick Demo Role Accounts */}
        <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Quick Demo Role Access (1-Click)
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                void performLogin("researcher@oceantrace.org", "OceanTrace123!")
              }
              className="flex flex-col items-center gap-1 rounded-lg border border-slate-200 bg-white p-2 text-[11px] font-semibold text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <User className="h-3.5 w-3.5 text-teal-600" />
              User
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                void performLogin("verifier@oceantrace.org", "OceanTrace123!")
              }
              className="flex flex-col items-center gap-1 rounded-lg border border-slate-200 bg-white p-2 text-[11px] font-semibold text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <FlaskConical className="h-3.5 w-3.5 text-emerald-600" />
              Verifier
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                void performLogin("admin@oceantrace.org", "OceanTrace123!")
              }
              className="flex flex-col items-center gap-1 rounded-lg border border-slate-200 bg-white p-2 text-[11px] font-semibold text-slate-700 hover:border-amber-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Shield className="h-3.5 w-3.5 text-amber-600" />
              Admin
            </button>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-slate-600 dark:text-slate-400">
          Don&apos;t have an account?{" "}
          <Link
            href="/signup"
            className="font-semibold text-teal-700 hover:underline dark:text-teal-400"
          >
            Create a contributor account
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-12">
          <div className="h-96 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
