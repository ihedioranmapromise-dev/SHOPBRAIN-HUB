"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { BrandMark } from "@/components/BrandMark";

const REMEMBER_KEY = "shopbrain_remember";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(REMEMBER_KEY, remember ? "1" : "0");
      }

      const supabase = createClient();
      const { error: err } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (err) {
        setError(
          err.message.includes("Invalid login")
            ? "Wrong email or password. Check and try again."
            : err.message.includes("Email not confirmed")
              ? "Confirm your email first (check inbox), then log in."
              : err.message
        );
        setLoading(false);
        return;
      }

      router.push("/desk");
      router.refresh();
    } catch {
      setError("Could not sign in. Check your connection.");
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen app-mesh flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center mb-6">
          <BrandMark size="md" />
          <p className="text-[11px] font-semibold tracking-widest text-gold uppercase mt-3">
            ShopBrain
          </p>
        </div>

        <div className="bg-white/90 backdrop-blur rounded-2xl shadow-lg shadow-navy/5 border border-white p-6 sm:p-8">
          <h1 className="text-xl font-bold text-navy mb-1">Log in</h1>
          <p className="text-sm text-gray-500 mb-6">Your shop account</p>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Email
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5">
                Password
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
              />
            </div>

            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                className="h-4 w-4 rounded border-gray-300 text-navy focus:ring-gold"
              />
              <span className="text-sm text-gray-700">Stay signed in on this device</span>
            </label>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3 py-2.5">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-navy text-white font-semibold py-3 text-sm disabled:opacity-60"
            >
              {loading ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="text-center text-[11px] text-gray-400 mt-4">
            Google sign-in can be enabled later (needs Client ID).
          </p>

          <p className="text-center text-sm text-gray-500 mt-5">
            No account?{" "}
            <Link href="/signup" className="text-navy font-semibold underline">
              Sign up
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}

const inputClass =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-base sm:text-sm outline-none focus:border-gold focus:ring-1 focus:ring-gold/30";
