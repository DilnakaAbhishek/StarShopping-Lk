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
  X,
  Clock,
  User,
  Edit3,
} from "lucide-react";

export default function SettingsPage() {
  const { user, permissions, refreshUser, loading: authLoading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"store" | "users" | "backup" | "audit" | "security">("store");

  // Owner Profile
  const [profileName, setProfileName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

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

  // Edit User Modal (for Team Accounts)
  const [editTargetUser, setEditTargetUser] = useState<any | null>(null);
  const [editUserName, setEditUserName] = useState("");
  const [savingEditUser, setSavingEditUser] = useState(false);
  const [editUserError, setEditUserError] = useState<string | null>(null);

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

  useEffect(() => {
    if (user?.name) {
      setProfileName(user.name);
    }
  }, [user?.name]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const trimmed = profileName.trim();
    if (!trimmed || trimmed.length < 2) {
      setProfileError("Display name must be at least 2 characters.");
      return;
    }
    setSavingProfile(true);
    setProfileError(null);
    setProfileSuccess(false);

    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        setProfileError(data.error || "Failed to update display name");
        return;
      }

      setProfileSuccess(true);
      await refreshUser();
      loadAllSettings();
      setTimeout(() => setProfileSuccess(false), 3500);
    } catch {
      setProfileError("Network error while updating display name.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTargetUser) return;
    const trimmed = editUserName.trim();
    if (!trimmed || trimmed.length < 2) {
      setEditUserError("Name must be at least 2 characters.");
      return;
    }

    setSavingEditUser(true);
    setEditUserError(null);
    try {
      const res = await fetch(`/api/users/${editTargetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        setEditUserError(data.error || "Failed to update user name");
        return;
      }

      if (editTargetUser.id === user?.id) {
        await refreshUser();
      }
      setEditTargetUser(null);
      loadAllSettings();
    } catch {
      setEditUserError("Network error while updating user.");
    } finally {
      setSavingEditUser(false);
    }
  };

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
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
            <Settings className="w-7 h-7 text-zinc-400" />
            <span>Settings & Store Controls</span>
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Configure store profile, manage employee accounts, and download backups.
          </p>
        </div>

        {/* Settings Navigation Tabs */}
        <div className="flex items-center gap-3 sm:gap-4 border-b border-zinc-800/80 pb-3.5 overflow-x-auto text-sm sm:text-base">
          {[
            { id: "store", label: "Store Info" },
            { id: "users", label: `Team Accounts (${usersList.length})` },
            { id: "backup", label: "Database Backup" },
            { id: "audit", label: "Activity Log" },
            { id: "security", label: "Security & Passwords" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-5 py-2.5 rounded-xl font-semibold whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? "bg-zinc-200 text-black shadow-sm"
                  : "text-zinc-400 hover:text-white hover:bg-zinc-800/50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* 1. STORE & OWNER PROFILE */}
        {activeTab === "store" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Owner Profile & Display Name Card */}
            <div className="bg-[#121215] border border-[#27272a] rounded-2xl p-6 sm:p-7 space-y-5 shadow-xl">
              <div className="flex items-center justify-between pb-3 border-b border-[#27272a]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white">Owner Profile</h3>
                    <p className="text-xs text-zinc-400">Update your personal account display name</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  {user?.role || "OWNER"}
                </span>
              </div>

              {profileSuccess && (
                <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs sm:text-sm rounded-xl flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <span>Display name updated successfully! Sidebar and dashboard reflect your changes.</span>
                </div>
              )}

              {profileError && (
                <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs sm:text-sm rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{profileError}</span>
                </div>
              )}

              <form onSubmit={handleSaveProfile} className="space-y-4 text-sm">
                <div>
                  <label className="block text-zinc-300 text-sm font-medium mb-1.5">
                    Account Username
                  </label>
                  <input
                    type="text"
                    disabled
                    value={`@${user?.username || "owner"}`}
                    className="w-full px-3.5 py-2.5 bg-[#09090b]/60 border border-zinc-800 rounded-xl text-zinc-400 font-mono text-sm cursor-not-allowed select-none"
                  />
                  <span className="text-[11px] text-zinc-500 mt-1 block">
                    Account username is fixed for terminal login and audit security.
                  </span>
                </div>

                <div>
                  <label className="block text-zinc-300 text-sm font-medium mb-1.5">
                    Owner Display Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    placeholder="e.g. Tharusha Perera"
                    className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base focus:outline-none focus:border-emerald-500"
                  />
                  <span className="text-[11px] text-zinc-500 mt-1 block">
                    This name appears on the left navigation, receipts, and activity audit logs.
                  </span>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingProfile || !profileName.trim() || profileName === user?.name}
                    className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-semibold rounded-xl text-sm flex items-center gap-2 transition-colors shadow-sm"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingProfile ? "Saving Name..." : "Update Owner Name"}</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Store Configuration Card */}
            <div className="bg-[#121215] border border-[#27272a] rounded-2xl p-6 sm:p-7 space-y-5 shadow-xl">
              <div className="flex items-center justify-between pb-3 border-b border-[#27272a]">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700/60 flex items-center justify-center text-zinc-300 shrink-0">
                    <Settings className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-white">Store Identity</h3>
                    <p className="text-xs text-zinc-400">Configure business information and receipt notes</p>
                  </div>
                </div>
              </div>

              {settingsSuccess && (
                <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm rounded-xl flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <span>Store profile updated successfully.</span>
                </div>
              )}

              <form onSubmit={handleSaveStore} className="space-y-4 text-sm">
                <div>
                  <label className="block text-zinc-300 text-sm font-medium mb-1.5">Store Name</label>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-zinc-300 text-sm font-medium mb-1.5">Currency Symbol</label>
                    <input
                      type="text"
                      required
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-sm focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-zinc-300 text-sm font-medium mb-1.5">Timezone</label>
                    <input
                      type="text"
                      required
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-sm focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-zinc-300 text-sm font-medium mb-1.5">Receipt Footer Note</label>
                  <input
                    type="text"
                    value={receiptFooter}
                    onChange={(e) => setReceiptFooter(e.target.value)}
                    placeholder="Thank you for shopping with us!"
                    className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-sm focus:outline-none"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-xl text-sm flex items-center gap-2 transition-colors shadow-sm"
                  >
                    <Save className="w-4 h-4" />
                    <span>{savingSettings ? "Saving..." : "Save Store Info"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 2. TEAM ACCOUNTS */}
        {activeTab === "users" && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                onClick={() => setShowAddUser(true)}
                className="flex items-center gap-2 px-4 py-2.5 bg-zinc-200 hover:bg-white text-black text-sm font-semibold rounded-xl transition-colors"
              >
                <UserPlus className="w-4 h-4 stroke-[2.5]" />
                <span>Add User Account</span>
              </button>
            </div>

            <div className="bg-[#121215] border border-[#27272a] rounded-2xl overflow-hidden shadow-xl">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#18181c] text-zinc-300 border-b border-[#27272a]">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">Username</th>
                    <th className="py-3.5 px-4 font-semibold">Name</th>
                    <th className="py-3.5 px-4 font-semibold">Role</th>
                    <th className="py-3.5 px-4 font-semibold text-center">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-200">
                  {usersList.map((u) => (
                    <tr key={u.id} className="hover:bg-zinc-800/30 transition-colors">
                      <td className="py-4 px-4 font-mono font-semibold text-white text-sm">
                        @{u.username}
                      </td>
                      <td className="py-4 px-4 font-medium text-white text-base">{u.name}</td>
                      <td className="py-4 px-4">
                        <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-zinc-800 text-zinc-300">
                          {u.role}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-center">
                        <span
                          className={`text-sm font-semibold ${
                            u.isActive ? "text-emerald-400" : "text-rose-400"
                          }`}
                        >
                          {u.isActive ? "Active" : "Disabled"}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              setEditTargetUser(u);
                              setEditUserName(u.name);
                              setEditUserError(null);
                            }}
                            className="text-xs font-semibold px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 transition-colors border border-zinc-700/60 flex items-center gap-1.5"
                            title="Update display name"
                          >
                            <Edit3 className="w-3.5 h-3.5 text-zinc-400" />
                            <span>Edit Name</span>
                          </button>
                          {u.id !== user?.id && (
                            <button
                              onClick={() => handleToggleUser(u)}
                              className="text-xs font-semibold px-2.5 py-1.5 rounded-lg text-zinc-400 hover:text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 transition-colors"
                            >
                              {u.isActive ? "Disable" : "Enable"}
                            </button>
                          )}
                        </div>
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
          <div className="max-w-xl bg-[#121215] border border-[#27272a] rounded-2xl p-6 sm:p-7 space-y-4 shadow-xl">
            <h3 className="text-base font-semibold text-white">One-Click Database Backup</h3>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Download a complete snapshot of all products, stock history, sales, and expenses to your computer.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row gap-3">
              <a
                href="/api/backup"
                download
                className="flex items-center justify-center gap-2 px-5 py-3 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-xl text-sm transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Download Backup (.json)</span>
              </a>

              <label className="flex items-center justify-center gap-2 px-5 py-3 bg-zinc-800 hover:bg-zinc-700 text-white font-medium rounded-xl text-sm cursor-pointer transition-colors">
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
              <div className="p-3.5 bg-zinc-800 text-sm text-zinc-200 rounded-xl mt-3">
                {restoreMsg}
              </div>
            )}
          </div>
        )}

        {/* 4. ACTIVITY AUDIT LOG */}
        {activeTab === "audit" && (
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl overflow-hidden shadow-xl">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#18181c] text-zinc-300 border-b border-[#27272a]">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Time</th>
                  <th className="py-3.5 px-4 font-semibold">Action</th>
                  <th className="py-3.5 px-4 font-semibold">User</th>
                  <th className="py-3.5 px-4 font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-zinc-200">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-zinc-800/30 transition-colors">
                    <td className="py-3.5 px-4 text-zinc-400 whitespace-nowrap font-mono text-xs">
                      {formatDate(log.createdAt, true)}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded text-xs font-mono bg-zinc-800 text-zinc-300">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-zinc-300 text-sm font-medium">
                      {log.user?.name || "System"}
                    </td>
                    <td className="py-3.5 px-4 text-zinc-400 text-sm max-w-md truncate">
                      {log.details}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 5. SECURITY & PASSWORDS */}
        {activeTab === "security" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#121215] border border-[#27272a] rounded-2xl p-6 sm:p-7 space-y-4 shadow-xl">
              <h3 className="text-base font-semibold text-white">Update Your Password</h3>

              {passSuccess && (
                <div className="p-3.5 bg-emerald-500/10 text-emerald-400 text-sm rounded-xl flex items-center gap-2">
                  <CheckCircle className="w-4 h-4" />
                  <span>Password updated successfully.</span>
                </div>
              )}

              {passError && (
                <div className="p-3.5 bg-rose-500/10 text-rose-400 text-sm rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4" />
                  <span>{passError}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword} className="space-y-4 text-sm">
                <div>
                  <label className="block text-zinc-300 text-sm font-medium mb-1.5">Current Password</label>
                  <input
                    type="password"
                    required
                    value={currentPass}
                    onChange={(e) => setCurrentPass(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-zinc-300 text-sm font-medium mb-1.5">New Password</label>
                  <input
                    type="password"
                    required
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 bg-zinc-200 hover:bg-white text-black font-semibold rounded-xl text-sm transition-colors"
                >
                  Change Password
                </button>
              </form>
            </div>

            {/* Session Security Overview */}
            <div className="bg-[#121215] border border-[#27272a] rounded-2xl p-6 sm:p-7 space-y-4 shadow-xl">
              <div className="flex items-center gap-2.5 text-emerald-400">
                <Shield className="w-5 h-5" />
                <h3 className="text-base font-semibold text-white">Terminal & Session Security</h3>
              </div>
              <p className="text-sm text-zinc-400">
                Active policies protecting store records and preventing unauthorized register access.
              </p>

              <div className="space-y-3 pt-2 text-sm">
                <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 flex items-start gap-3">
                  <Clock className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-zinc-200 block">30-Minute Inactivity Lock</span>
                    <span className="text-xs text-zinc-400">
                      Unattended terminals automatically log out after 30 minutes without mouse or keyboard input.
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 flex items-start gap-3">
                  <Lock className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-zinc-200 block">Restart Protection (Direct to Login)</span>
                    <span className="text-xs text-zinc-400">
                      Closing the browser or restarting always directs staff directly to the login page.
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 flex items-start gap-3">
                  <Key className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-semibold text-zinc-200 block">8-Hour Shift Session Limit</span>
                    <span className="text-xs text-zinc-400">
                      Server sessions expire after 8 hours to align with daily staff shifts.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Add User Modal */}
      {showAddUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-semibold text-white">New User Account</h3>
              <button
                onClick={() => setShowAddUser(false)}
                className="text-zinc-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="space-y-4 text-sm">
              <div>
                <label className="block text-zinc-300 text-sm font-medium mb-1.5">Username *</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. kasun2"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-zinc-300 text-sm font-medium mb-1.5">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kasun Jayasuriya"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-zinc-300 text-sm font-medium mb-1.5">Role</label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-sm focus:outline-none"
                >
                  <option value="STAFF">SHOP STAFF (Record sales, view stock)</option>
                  <option value="MANAGER">SHOP HELPER / MANAGER (Manage stock, override sales, record expenses)</option>
                  <option value="OWNER">OWNER (Full access, costs & settings)</option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-300 text-sm font-medium mb-1.5">Password *</label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAddUser(false)}
                  className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-sm font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={userLoading}
                  className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-xl text-sm transition-colors"
                >
                  {userLoading ? "Saving..." : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Edit User Display Name Modal */}
      {editTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-sm sm:max-w-md overflow-hidden shadow-2xl flex flex-col">
            <div className="p-4 border-b border-[#27272a] flex items-center justify-between bg-[#141417]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">Update Display Name</h3>
                  <p className="text-xs text-zinc-400 font-mono">@{editTargetUser.username}</p>
                </div>
              </div>
              <button
                onClick={() => setEditTargetUser(null)}
                className="text-zinc-400 hover:text-white p-1.5 rounded-lg hover:bg-zinc-800 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditUser} className="p-5 sm:p-6 space-y-4 text-sm">
              {editUserError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                  {editUserError}
                </div>
              )}

              <div>
                <label className="block text-zinc-300 text-sm font-medium mb-1.5">
                  Full Display Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={editUserName}
                  onChange={(e) => setEditUserName(e.target.value)}
                  placeholder="e.g. Tharusha Perera"
                  className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base focus:outline-none focus:border-emerald-500"
                />
                <span className="text-[11px] text-zinc-500 mt-1 block">
                  Shown across the POS navigation, transaction receipts, and activity audit logs.
                </span>
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setEditTargetUser(null)}
                  disabled={savingEditUser}
                  className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-sm font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEditUser || !editUserName.trim()}
                  className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-semibold rounded-xl text-sm transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  <Save className="w-4 h-4" />
                  <span>{savingEditUser ? "Saving..." : "Save Name"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
