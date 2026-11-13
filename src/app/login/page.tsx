"use client";

import React, { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Store, Lock, User, AlertCircle, ArrowRight, Clock } from "lucide-react";

function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { refreshUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const isTimeout = searchParams.get("reason") === "timeout";

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Login failed. Please check credentials.");
        return;
      }

      // Mark session active in this browser tab
      if (typeof window !== "undefined") {
        sessionStorage.setItem("startshopping_session_active", "true");
        localStorage.setItem("startshopping_last_active", Date.now().toString());
      }

      await refreshUser();
      router.push("/");
    } catch {
      setError("Network or server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (u: string, p: string) => {
    setUsername(u);
    setPassword(p);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#09090b] flex flex-col justify-center items-center p-4 text-zinc-100">
      <div className="w-full max-w-sm sm:max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <Store className="w-7 h-7" />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-white">
            startshopping
          </h1>
          <p className="text-sm text-zinc-400">
            Internal Stock & Sales Management
          </p>
        </div>

        {/* Login Box */}
        <div className="bg-[#121215] border border-[#27272a] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="border-b border-zinc-800 pb-3.5">
            <h2 className="text-base font-semibold text-white">Sign in to your account</h2>
            <p className="text-sm text-zinc-400 mt-0.5">
              Authorized staff and manager access only.
            </p>
          </div>

          {isTimeout && (
            <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-sm text-amber-300">
              <Clock className="w-5 h-5 shrink-0 text-amber-400 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-200">Session Timed Out</p>
                <p className="text-xs text-amber-300/80 mt-0.5">
                  You were automatically logged out due to 30 minutes of inactivity. Please sign in to resume.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-sm text-rose-300">
              <AlertCircle className="w-5 h-5 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4 text-sm">
            <div>
              <label className="block text-zinc-300 font-medium text-sm mb-1.5">
                Username
              </label>
              <div className="relative">
                <User className="w-5 h-5 text-zinc-500 absolute left-3.5 top-3.5" />
                <input
                  type="text"
                  required
                  autoFocus
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. owner, staff, helper"
                  className="w-full pl-11 pr-4 py-3 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-zinc-300 font-medium text-sm mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 text-zinc-500 absolute left-3.5 top-3.5" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-11 pr-4 py-3 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-black font-bold rounded-xl text-base transition-all flex items-center justify-center gap-2 shadow-sm"
            >
              {loading ? (
                <span>Signing in...</span>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>

          {/* Quick Credential Fillers */}
          <div className="pt-4 border-t border-zinc-800">
            <span className="text-xs text-zinc-400 block mb-2 font-medium">Click to fill account:</span>
            <div className="grid grid-cols-3 gap-2 text-center">
              <button
                type="button"
                onClick={() => quickFill("owner", "OwnerPass@2026")}
                className="py-2 px-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-sm font-semibold text-zinc-200 transition-colors"
              >
                Owner
              </button>
              <button
                type="button"
                onClick={() => quickFill("staff", "StaffPass@2026")}
                className="py-2 px-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-sm font-semibold text-zinc-200 transition-colors"
              >
                Staff
              </button>
              <button
                type="button"
                onClick={() => quickFill("helper", "HelperPass@2026")}
                className="py-2 px-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-xl text-sm font-semibold text-zinc-200 transition-colors"
              >
                Helper
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#09090b] flex items-center justify-center text-zinc-400">
          Loading login...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
