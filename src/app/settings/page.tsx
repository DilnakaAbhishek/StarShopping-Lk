"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import {
  Settings,
  Database,
  Download,
  Upload,
  Lock,
  Save,
  CheckCircle,
  AlertCircle,
  Shield,
  Clock,
  Terminal,
} from "lucide-react";

export default function SettingsPage() {
  const { user, permissions, refreshUser, loading: authLoading } = useAuth();
  const router = useRouter();

  // Settings State
  const [businessName, setBusinessName] = useState("");
  const [currency, setCurrency] = useState("Rs.");
  const [timezone, setTimezone] = useState("Asia/Colombo");
  const [allowNegativeStock, setAllowNegativeStock] = useState(false);
  const [lowStockDefault, setLowStockDefault] = useState(5);
  const [receiptFooter, setReceiptFooter] = useState("");

  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(false);
  const [settingsError, setSettingsError] = useState<string | null>(null);

  // Password Change State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passLoading, setPassLoading] = useState(false);
  const [passSuccess, setPassSuccess] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);

  // Restore State
  const [restoring, setRestoring] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    } else if (user && !permissions?.canManageSettings) {
      router.push("/");
    } else if (user) {
      fetch("/api/settings")
        .then((r) => r.json())
        .then((data) => {
          if (data.settings) {
            setBusinessName(data.settings.businessName || "");
            setCurrency(data.settings.currency || "Rs.");
            setTimezone(data.settings.timezone || "Asia/Colombo");
            setAllowNegativeStock(Boolean(data.settings.allowNegativeStock));
            setLowStockDefault(data.settings.lowStockDefault || 5);
            setReceiptFooter(data.settings.receiptFooter || "");
          }
        })
        .finally(() => setLoading(false));
    }
  }, [user, permissions, authLoading, router]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError(null);
    setSettingsSuccess(false);
    setSavingSettings(true);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: businessName.trim(),
          currency: currency.trim(),
          timezone: timezone.trim(),
          allowNegativeStock,
          lowStockDefault: Number(lowStockDefault),
          receiptFooter: receiptFooter.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSettingsError(data.error || "Failed to update settings");
        return;
      }

      setSettingsSuccess(true);
      refreshUser();
      setTimeout(() => setSettingsSuccess(false), 4000);
    } catch {
      setSettingsError("Network error while saving settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(false);
    setPassLoading(true);

    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });

      const data = await res.json();
      if (!res.ok) {
        setPassError(data.error || "Failed to change password");
        return;
      }

      setPassSuccess(true);
      setCurrentPassword("");
      setNewPassword("");
      setTimeout(() => setPassSuccess(false), 4000);
    } catch {
      setPassError("Network error changing password.");
    } finally {
      setPassLoading(false);
    }
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!confirm("WARNING: Restoring a backup will overwrite current database records with the backup file data. Are you sure you want to proceed?")) {
      e.target.value = "";
      return;
    }

    setRestoring(true);
    setRestoreMessage(null);

    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const content = JSON.parse(event.target?.result as string);
          const res = await fetch("/api/backup", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(content),
          });

          const data = await res.json();
          if (res.ok) {
            setRestoreMessage("✓ Database restored successfully from backup.");
            refreshUser();
          } else {
            setRestoreMessage(`Error restoring: ${data.error || "Invalid file"}`);
          }
        } catch {
          setRestoreMessage("Error: Selected file is not valid JSON.");
        } finally {
          setRestoring(false);
          e.target.value = "";
        }
      };
      reader.readAsText(file);
    } catch {
      setRestoring(false);
      setRestoreMessage("Error reading file.");
    }
  };

  return (
    <div className="min-h-screen bg-[#07080a] text-slate-100 flex flex-col">
      <Navbar />

      <main className="max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6 flex-1">
        {/* Header */}
        <div className="pb-2 border-b border-[#1c2230]">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Settings className="w-6 h-6 text-slate-400" />
            <span>Store Configuration & Data Management</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Manage store details, currency formatting, security credentials, and complete database backups.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* LEFT: Business Profile & Preferences */}
          <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl p-5 space-y-4 shadow-xl">
            <h2 className="text-sm font-bold text-white flex items-center gap-2 border-b border-[#1c2230] pb-2">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span>Store Profile & Operations</span>
            </h2>

            {settingsSuccess && (
              <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span>Store configuration updated successfully.</span>
              </div>
            )}

            {settingsError && (
              <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400" />
                <span>{settingsError}</span>
              </div>
            )}

            <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Business Store Name
                </label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-white text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Currency Symbol
                  </label>
                  <input
                    type="text"
                    required
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    placeholder="e.g. Rs. or $"
                    className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Store Time Zone
                  </label>
                  <input
                    type="text"
                    required
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    placeholder="e.g. Asia/Colombo"
                    className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Default Low Stock Alert Threshold
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={lowStockDefault}
                  onChange={(e) => setLowStockDefault(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Receipt Footer Note
                </label>
                <input
                  type="text"
                  value={receiptFooter}
                  onChange={(e) => setReceiptFooter(e.target.value)}
                  placeholder="Thank you for shopping with us!"
                  className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-all shadow-md"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingSettings ? "Saving..." : "Save Settings"}</span>
                </button>
              </div>
            </form>
          </div>

          {/* RIGHT: Database Backup & Disaster Recovery */}
          <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl p-5 space-y-4 shadow-xl">
            <h2 className="text-sm font-bold text-white flex items-center gap-2 border-b border-[#1c2230] pb-2">
              <Database className="w-4 h-4 text-cyan-400" />
              <span>Database Backup & Restoration</span>
            </h2>

            <p className="text-xs text-slate-300 leading-relaxed">
              Maintain full ownership of your retail data. You can download an immediate full snapshot of your sales, products, expenses, and audit history.
            </p>

            <div className="space-y-3 pt-1">
              <div className="p-3.5 rounded-lg bg-[#141926] border border-[#242c3d] flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-white">Export Full JSON Backup</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Download complete snapshot of all tables & transactions.
                  </div>
                </div>
                <a
                  href="/api/backup"
                  download
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-lg text-xs font-bold shadow-md transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Backup</span>
                </a>
              </div>

              <div className="p-3.5 rounded-lg bg-[#141926] border border-[#242c3d] flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-white">Restore from Backup</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    Upload a previously exported JSON backup file.
                  </div>
                </div>
                <label className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1f283a] hover:bg-[#28354d] text-slate-200 border border-[#303e5c] rounded-lg text-xs font-bold cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{restoring ? "Restoring..." : "Upload File"}</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleRestoreFile}
                    disabled={restoring}
                    className="hidden"
                  />
                </label>
              </div>

              {restoreMessage && (
                <div className="p-3 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-xs text-cyan-300">
                  {restoreMessage}
                </div>
              )}
            </div>

            {/* CLI Backup Commands Instruction */}
            <div className="pt-3 border-t border-[#1c2230]">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 mb-2">
                <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                <span>Automated CLI Backup Commands:</span>
              </div>
              <div className="bg-[#080a0f] border border-[#242c3d] rounded-lg p-2.5 font-mono text-[11px] text-slate-400 space-y-1">
                <div># One-command database snapshot:</div>
                <div className="text-emerald-300">npm run db:backup</div>
                <div className="pt-1"># Restore database file:</div>
                <div className="text-emerald-300">node scripts/restore.mjs backups/tharuwa-db-*.sqlite</div>
              </div>
            </div>
          </div>
        </div>

        {/* Change Own Password Box */}
        <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl p-5 max-w-xl shadow-xl space-y-3">
          <h2 className="text-sm font-bold text-white flex items-center gap-2 border-b border-[#1c2230] pb-2">
            <Lock className="w-4 h-4 text-purple-400" />
            <span>Change Your Account Password</span>
          </h2>

          {passSuccess && (
            <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-300 flex items-center gap-2">
              <CheckCircle className="w-4 h-4" />
              <span>Password changed successfully.</span>
            </div>
          )}

          {passError && (
            <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4" />
              <span>{passError}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  New Password (min 6 chars)
                </label>
                <input
                  type="password"
                  required
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-white focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={passLoading}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-all shadow-md"
            >
              {passLoading ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

