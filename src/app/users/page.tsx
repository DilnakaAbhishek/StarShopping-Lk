"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import { formatDate } from "@/lib/formatters";
import {
  Users,
  UserPlus,
  ShieldAlert,
  Key,
  CheckCircle,
  XCircle,
  AlertCircle,
  RefreshCw,
  X,
} from "lucide-react";

export default function UsersPage() {
  const { user, permissions, loading: authLoading } = useAuth();
  const router = useRouter();

  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Create User Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newName, setNewName] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<"OWNER" | "MANAGER" | "STAFF">("STAFF");
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Reset Password Modal
  const [resetTargetUser, setResetTargetUser] = useState<any | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState("");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/users");
      const data = await res.json();
      if (data.users) setUsers(data.users);
    } catch (err) {
      console.error("Fetch users error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    } else if (user && !permissions?.canManageUsers) {
      router.push("/");
    } else if (user) {
      fetchUsers();
    }
  }, [user, permissions, authLoading, router, fetchUsers]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreateLoading(true);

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

      const data = await res.json();
      if (!res.ok) {
        setCreateError(data.error || "Failed to create user");
        return;
      }

      setShowCreateModal(false);
      setNewUsername("");
      setNewName("");
      setNewPassword("");
      fetchUsers();
    } catch {
      setCreateError("Network error while creating user.");
    } finally {
      setCreateLoading(false);
    }
  };

  const toggleUserStatus = async (targetUser: any) => {
    if (targetUser.id === user?.id) {
      alert("You cannot disable your own active owner account.");
      return;
    }

    const nextStatus = !targetUser.isActive;
    const confirmMsg = nextStatus
      ? `Re-activate login for '${targetUser.username}'?`
      : `Immediately disable '${targetUser.username}'? They will be logged out and unable to access the system.`;

    if (!confirm(confirmMsg)) return;

    try {
      const res = await fetch(`/api/users/${targetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextStatus }),
      });

      if (res.ok) fetchUsers();
      else {
        const data = await res.json();
        alert(data.error || "Action failed");
      }
    } catch {
      alert("Network error updating status.");
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordVal || resetPasswordVal.length < 6) {
      setResetError("Password must be at least 6 characters.");
      return;
    }

    setResetLoading(true);
    setResetError(null);

    try {
      const res = await fetch(`/api/users/${resetTargetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newPassword: resetPasswordVal }),
      });

      const data = await res.json();
      if (!res.ok) {
        setResetError(data.error || "Failed to reset password");
        return;
      }

      setResetTargetUser(null);
      setResetPasswordVal("");
      alert(`Password for '${resetTargetUser.username}' was reset successfully.`);
    } catch {
      setResetError("Network error resetting password.");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07080a] text-slate-100 flex flex-col">
      <Navbar />

      <main className="max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6 flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#1c2230]">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Users className="w-6 h-6 text-purple-400" />
              <span>User & Role Permissions Management</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Restricted to Owner. Public registration is permanently closed. Manage team accounts, roles, and security access.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchUsers}
              title="Refresh Users"
              className="p-2 bg-[#121622] hover:bg-[#1a2130] border border-[#242c3d] rounded-lg text-slate-300 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold shadow-lg shadow-purple-950/40 transition-all"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Staff / Manager Account</span>
            </button>
          </div>
        </div>

        {/* Roles Reference Box */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-[#0f131c] border border-purple-500/30 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-purple-300">ROLE: OWNER</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200">Full Control</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Access to all financial profit/loss reports, cost prices, database backups, audit logs, user management, and store settings.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0f131c] border border-cyan-500/30 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-cyan-300">ROLE: MANAGER (Trusted Helper)</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-200">Store Operations</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Can manage inventory, restock, see costs, authorize sales overrides, record expenses, void sales, and review P&L reports.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-[#0f131c] border border-emerald-500/30 space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-300">ROLE: SHOP STAFF</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200">Point of Sale</span>
            </div>
            <p className="text-[11px] text-slate-400">
              Can record sales and view inventory needed for selling. Wholesale cost prices and financial profit figures are strictly hidden.
            </p>
          </div>
        </div>

        {/* Users Table */}
        <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#141924] text-slate-400 border-b border-[#1c2230]">
                <tr>
                  <th className="py-3 px-4 font-medium">Username</th>
                  <th className="py-3 px-4 font-medium">Full Name</th>
                  <th className="py-3 px-4 font-medium">Assigned Role</th>
                  <th className="py-3 px-4 font-medium text-center">Status</th>
                  <th className="py-3 px-4 font-medium">Last Login</th>
                  <th className="py-3 px-4 font-medium">Account Created</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1c2230] text-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-400">
                      Loading user accounts...
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#141926]/50 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-white">
                        @{u.username}
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {u.name}
                        {u.id === user?.id && (
                          <span className="ml-2 text-[10px] text-purple-400 italic">(You)</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${
                            u.role === "OWNER"
                              ? "bg-purple-500/15 text-purple-300 border-purple-500/30"
                              : u.role === "MANAGER"
                              ? "bg-cyan-500/15 text-cyan-300 border-cyan-500/30"
                              : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        {u.isActive ? (
                          <span className="inline-flex items-center gap-1 text-emerald-400 text-[11px] font-semibold">
                            <CheckCircle className="w-3.5 h-3.5" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-400 text-[11px] font-semibold">
                            <XCircle className="w-3.5 h-3.5" />
                            Disabled
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                        {formatDate(u.lastLoginAt, true)}
                      </td>
                      <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                        {formatDate(u.createdAt, false)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setResetTargetUser(u);
                              setResetPasswordVal("");
                              setResetError(null);
                            }}
                            title="Reset user password"
                            className="p-1.5 bg-[#1a2130] hover:bg-slate-700 text-slate-300 rounded transition-colors"
                          >
                            <Key className="w-3.5 h-3.5" />
                          </button>

                          {u.id !== user?.id && (
                            <button
                              onClick={() => toggleUserStatus(u)}
                              className={`px-2 py-1 rounded text-[11px] font-semibold border transition-colors ${
                                u.isActive
                                  ? "bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white border-rose-500/30"
                                  : "bg-emerald-500/10 hover:bg-emerald-600 text-emerald-300 hover:text-white border-emerald-500/30"
                              }`}
                            >
                              {u.isActive ? "Disable" : "Enable"}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Create User Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#0f131c] border border-[#242c3d] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col">
            <div className="p-4 border-b border-[#1c2230] flex items-center justify-between bg-[#121622]">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-purple-400" />
                <h3 className="text-sm font-bold text-white">Create New User Account</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-[#1a2130] rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateUser} className="p-5 space-y-4">
              {createError && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{createError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Username (Unique handle) *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. kasun2, bandara"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-purple-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Full Name / Display Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kasun Fernando"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Assigned Security Role *
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as any)}
                  className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-purple-500"
                >
                  <option value="STAFF">SHOP STAFF (Record sales, view stock only)</option>
                  <option value="MANAGER">STORE MANAGER (Inventory, costs, expenses, reports)</option>
                  <option value="OWNER">OWNER (Full system administration)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Initial Password (Minimum 6 characters) *
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-purple-500 font-mono"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={createLoading}
                  className="px-4 py-2 bg-[#161b26] hover:bg-[#1e2434] text-slate-300 rounded-lg text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createLoading}
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-all shadow-md"
                >
                  {createLoading ? "Creating..." : "Create Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#0f131c] border border-[#242c3d] rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Key className="w-5 h-5 text-amber-400" />
              <h3 className="text-sm font-bold text-white">
                Reset Password: @{resetTargetUser.username}
              </h3>
            </div>

            {resetError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{resetError}</span>
              </div>
            )}

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Enter New Password
                </label>
                <input
                  type="password"
                  required
                  autoFocus
                  placeholder="••••••••••••"
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                  className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-amber-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setResetTargetUser(null)}
                  disabled={resetLoading}
                  className="px-4 py-2 bg-[#161b26] hover:bg-[#1e2434] text-slate-300 rounded-lg text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white rounded-lg text-xs font-bold transition-all"
                >
                  {resetLoading ? "Saving..." : "Set New Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

