"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import { formatDate } from "@/lib/formatters";
import {
  Settings,
  Users,
  Database,
  Shield,
  Key,
  Download,
  Upload,
  UserPlus,
  CheckCircle,
  AlertCircle,
  Save,
  Lock,
} from "lucide-react";

export default function SettingsPage() {
  const { user, permissions, refreshUser, loading: authLoading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"store" | "users" | "backup" | "audit" | "security">("store");

  // Store Settings
  const [businessName, setBusinessName] = useState("");
  const [currency, setCurrency] = useState("Rs.");
  const [timezone, setTimezone] = useState("Asia/Colombo");
  const [receiptFooter, setReceiptFooter] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSuccess, setSettingsSuccess] = useState(false);

  // Users
  const [usersList, setUsersList] = useState<any[]>([]);
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"OWNER" | "MANAGER" | "STAFF">("STAFF");
  const [userLoading, setUserLoading] = useState(false);

  // Audit Logs
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  // Password Change
  const [currentPass, setCurrentPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [passSuccess, setPassSuccess] = useState(false);
  const [passError, setPassError] = useState<string | null>(null);

  // Backup / Restore
  const [restoring, setRestoring] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);

  const loadAllSettings = useCallback(async () => {
    try {
      const [setRes, usrRes, audRes] = await Promise.all([
        fetch("/api/settings").then((r) => r.json()),
        fetch("/api/users").then((r) => r.json()),
        fetch("/api/audit-logs?limit=30").then((r) => r.json()),
      ]);

      if (setRes.settings) {
        setBusinessName(setRes.settings.businessName || "");
        setCurrency(setRes.settings.currency || "Rs.");
        setTimezone(setRes.settings.timezone || "Asia/Colombo");
        setReceiptFooter(setRes.settings.receiptFooter || "");
      }
      if (usrRes.users) setUsersList(usrRes.users);
      if (audRes.logs) setAuditLogs(audRes.logs);
    } catch (err) {
      console.error("Load settings error:", err);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    } else if (user && !permissions?.canManageSettings) {
      router.push("/");
    } else if (user) {
      loadAllSettings();
    }
  }, [user, permissions, authLoading, router, loadAllSettings]);

  const handleSaveStore = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSettingsSuccess(false);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName: businessName.trim(),
          currency: currency.trim(),
          timezone: timezone.trim(),
          allowNegativeStock: false,
          lowStockDefault: 5,
          receiptFooter: receiptFooter.trim() || null,
        }),
      });

      if (res.ok) {
        setSettingsSuccess(true);
        refreshUser();
        setTimeout(() => setSettingsSuccess(false), 3000);
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserLoading(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername.trim(),
          name: newName.trim(),
          password: newPassword,
          role: newRole,
        }),
      });

      if (res.ok) {
        setShowAddUser(false);
        setNewUsername("");
        setNewName("");
        setNewPassword("");
        loadAllSettings();
      }
    } finally {
      setUserLoading(false);
    }
  };

  const handleToggleUser = async (targetUser: any) => {
    if (targetUser.id === user?.id) return;
    const nextStatus = !targetUser.isActive;
    if (!confirm(`${nextStatus ? "Enable" : "Disable"} login for '${targetUser.username}'?`)) return;

    await fetch(`/api/users/${targetUser.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: nextStatus }),
    });
    loadAllSettings();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    setPassSuccess(false);

    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword: currentPass, newPassword: newPass }),
      });

      if (res.ok) {
        setPassSuccess(true);
        setCurrentPass("");
        setNewPass("");
      } else {
        const d = await res.json();
        setPassError(d.error || "Failed to update password");
      }
    } catch {
      setPassError("Network error");
    }
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!confirm("Restore database from this backup file? Existing data will be replaced.")) {
      e.target.value = "";
      return;
    }

    setRestoring(true);
    setRestoreMsg(null);

    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string);
        const res = await fetch("/api/backup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed),
        });

        if (res.ok) {
          setRestoreMsg("✓ Database restored successfully!");
          loadAllSettings();
        } else {
          setRestoreMsg("Failed to restore backup.");
        }
      } catch {
        setRestoreMsg("Invalid backup file.");
      } finally {
        setRestoring(false);
        e.target.value = "";
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      <Navbar />

      <main className="max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6 flex-1">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
            <Settings className="w-6 h-6 text-zinc-400" />
            <span>Settings & Store Controls</span>
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Configure store profile, manage employee accounts, and download backups.
          </p>
        </div>

        {/* Settings Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-zinc-800 pb-3 overflow-x-auto text-xs">
          {[
            { id: "store", label: "Store Info" },
            { id: "users", label: `Team Accounts (${usersList.length})` },
            { id: "backup", label: "Database Backup" },
            { id: "audit", label: "Activity Log" },
            { id: "security", label: "Change Password" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3.5 py-1.5 rounded-lg font-semibold whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? "bg-zinc-200 text-black"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* 1. STORE PROFILE */}
        {activeTab === "store" && (
          <div className="max-w-xl bg-[#121215] border border-[#27272a] rounded-2xl p-6 space-y-4 shadow-xl">
            {settingsSuccess && (
              <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-xl flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                <span>Store profile updated successfully.</span>
              </div>
            )}

            <form onSubmit={handleSaveStore} className="space-y-4 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">Store Name</label>
                <input
                  type="text"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-zinc-400 mb-1">Currency Symbol</label>
                  <input
                    type="text"
                    required
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-zinc-400 mb-1">Timezone</label>
                  <input
                    type="text"
                    required
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">Receipt Footer Note</label>
                <input
                  type="text"
                  value={receiptFooter}
                  onChange={(e) => setReceiptFooter(e.target.value)}
                  placeholder="Thank you for shopping with us!"
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white focus:outline-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-xl text-xs flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingSettings ? "Saving..." : "Save Store Info"}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {/* 2. TEAM ACCOUNTS */}
        {activeTab === "users" && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                onClick={() => setShowAddUser(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-zinc-200 hover:bg-white text-black text-xs font-semibold rounded-xl"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add User Account</span>
              </button>
            </div>

            <div className="bg-[#121215] border border-[#27272a] rounded-2xl overflow-hidden shadow-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#18181c] text-zinc-400 border-b border-[#27272a]">
                  <tr>
                    <th className="py-3 px-4 font-medium">Username</th>
                    <th className="py-3 px-4 font-medium">Name</th>
                    <th className="py-3 px-4 font-medium">Role</th>
                    <th className="py-3 px-4 font-medium text-center">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-200">
                  {usersList.map((u) => (
                    <tr key={u.id} className="hover:bg-zinc-800/30">
                      <td className="py-3.5 px-4 font-mono font-semibold text-white">
                        @{u.username}
                      </td>
                      <td className="py-3.5 px-4">{u.name}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-zinc-800 text-zinc-300">
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span
                          className={`text-xs font-medium ${
                            u.isActive ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          {u.isActive ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {u.id !== user?.id && (
                          <button
                            onClick={() => handleToggleUser(u)}
                            className="text-xs text-zinc-400 hover:text-white"
                          >
                            {u.isActive ? "Disable" : "Enable"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. DATABASE BACKUP */}
        {activeTab === "backup" && (
          <div className="max-w-xl bg-[#121215] border border-[#27272a] rounded-2xl p-6 space-y-4 shadow-xl">
            <h3 className="text-sm font-semibold text-white">One-Click Database Backup</h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Download a complete snapshot of all products, stock history, sales, and expenses to your computer.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <a
                href="/api/backup"
                download
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-xl text-xs transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Backup (.json)</span>
              </a>

              <label className="flex items-center justify-center gap-2 px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-white font-medium rounded-xl text-xs cursor-pointer transition-colors">
                <Upload className="w-4 h-4" />
                <span>{restoring ? "Restoring..." : "Restore from Backup"}</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleRestore}
                  disabled={restoring}
                  className="hidden"
                />
              </label>
            </div>

            {restoreMsg && (
              <div className="p-3 bg-zinc-800 text-xs text-zinc-200 rounded-xl mt-3">
                {restoreMsg}
              </div>
            )}
          </div>
        )}

        {/* 4. ACTIVITY AUDIT LOG */}
        {activeTab === "audit" && (
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl overflow-hidden shadow-xl">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#18181c] text-zinc-400 border-b border-[#27272a]">
                <tr>
                  <th className="py-3 px-4 font-medium">Time</th>
                  <th className="py-3 px-4 font-medium">Action</th>
                  <th className="py-3 px-4 font-medium">User</th>
                  <th className="py-3 px-4 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-zinc-200">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-800/30">
                    <td className="py-3 px-4 text-zinc-400 whitespace-nowrap font-mono text-[11px]">
                      {formatDate(log.createdAt, true)}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-zinc-800 text-zinc-300">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-zinc-300">
                      {log.user?.name || "System"}
                    </td>
                    <td className="py-3 px-4 text-zinc-400 max-w-md truncate">
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. CHANGE PASSWORD */}
        {activeTab === "security" && (
          <div className="max-w-md bg-[#121215] border border-[#27272a] rounded-2xl p-6 space-y-4 shadow-xl">
            <h3 className="text-sm font-semibold text-white">Update Your Password</h3>

            {passSuccess && (
              <div className="p-3 bg-emerald-500/10 text-emerald-400 text-xs rounded-xl flex items-center gap-2">
                <CheckCircle className="w-4 h-4" />
                <span>Password updated successfully.</span>
              </div>
            )}

            {passError && (
              <div className="p-3 bg-rose-500/10 text-rose-400 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                <span>{passError}</span>
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={currentPass}
                  onChange={(e) => setCurrentPass(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="px-4 py-2 bg-zinc-200 hover:bg-white text-black font-semibold rounded-xl text-xs"
              >
                Change Password
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Add User Modal */}
      {showAddUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-sm p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
              <h3 className="text-sm font-semibold text-white">New User Account</h3>
              <button
                onClick={() => setShowAddUser(false)}
                className="text-zinc-400 hover:text-white"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-3 text-xs">
              <div>
                <label className="block text-zinc-400 mb-1">Username *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. kasun2"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kasun Jayasuriya"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as any)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white focus:outline-none"
                >
                  <option value="STAFF">SHOP STAFF (Record sales, view stock)</option>
                  <option value="MANAGER">STORE MANAGER (Inventory, costs, expenses)</option>
                  <option value="OWNER">OWNER (Full access)</option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-400 mb-1">Password *</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className="px-4 py-2 bg-zinc-800 text-zinc-300 rounded-xl text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={userLoading}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-xl text-xs"
                >
                  {userLoading ? "Saving..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
