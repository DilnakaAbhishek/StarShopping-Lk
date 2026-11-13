"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Store, Lock, User, AlertCircle, ArrowRight, ShieldCheck } from "lucide-react";

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { refreshUser } = useAuth();
  const router = useRouter();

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

      await refreshUser();
      router.push("/");
    } catch {
      setError("Network or server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (user: string, pass: string) => {
    setUsername(user);
    setPassword(pass);
    setError(null);
  };

  return (
    <div className="min-h-screen bg-[#07080a] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md">
        {/* Brand Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-700/80 text-emerald-400 mb-3 shadow-xl">
            <Store className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Tharuwa Retail Store
          </h1>
          <p className="text-xs text-slate-400 mt-1 uppercase tracking-widest font-mono">
            Internal POS & Inventory System
          </p>
        </div>

        {/* Login Box */}
        <div className="bg-[#0f121a] border border-[#1c2230] rounded-xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 via-cyan-500 to-purple-500" />

          <div className="mb-6">
            <h2 className="text-lg font-semibold text-slate-100">Sign in to your account</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Authorized business staff only. All actions are audited.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Username
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <User className="w-4 h-4" />
                </div>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. owner, staff, helper"
                  className="w-full pl-9 pr-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full pl-9 pr-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-medium rounded-lg text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-950/40"
            >
              {loading ? (
                <span>Signing in...</span>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick Credential Switcher for testing/demo */}
          <div className="mt-6 pt-5 border-t border-[#1c2230]">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 mb-2.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Initial Configured Accounts (Click to autofill):</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => quickFill("owner", "OwnerPass@2026")}
                className="py-1.5 px-2 bg-[#141924] hover:bg-[#1a2130] border border-[#242c3d] rounded text-left transition-colors"
              >
                <div className="text-[11px] font-bold text-purple-300">Owner</div>
                <div className="text-[9px] text-slate-400 font-mono truncate">owner</div>
              </button>
              <button
                type="button"
                onClick={() => quickFill("staff", "StaffPass@2026")}
                className="py-1.5 px-2 bg-[#141924] hover:bg-[#1a2130] border border-[#242c3d] rounded text-left transition-colors"
              >
                <div className="text-[11px] font-bold text-emerald-300">Staff</div>
                <div className="text-[9px] text-slate-400 font-mono truncate">staff</div>
              </button>
              <button
                type="button"
                onClick={() => quickFill("helper", "HelperPass@2026")}
                className="py-1.5 px-2 bg-[#141924] hover:bg-[#1a2130] border border-[#242c3d] rounded text-left transition-colors"
              >
                <div className="text-[11px] font-bold text-cyan-300">Manager</div>
                <div className="text-[9px] text-slate-400 font-mono truncate">helper</div>
              </button>
            </div>
          </div>
        </div>

        {/* Security Notice */}
        <div className="text-center mt-6 text-[11px] text-slate-400">
          Internal store operations. Public registration is permanently disabled.
        </div>
      </div>
    </div>
  );
}

