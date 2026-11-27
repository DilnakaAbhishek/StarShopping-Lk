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
  Edit3,
  Save,
  User,
} from "lucide-react";

export default function UsersPage() {
  const { user, permissions, refreshUser, loading: authLoading } = useAuth();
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

  // Edit User Name Modal
  const [editTargetUser, setEditTargetUser] = useState<any | null>(null);
  const [editUserName, setEditUserName] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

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

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTargetUser) return;
    const trimmed = editUserName.trim();
    if (!trimmed || trimmed.length < 2) {
      setEditError("Name must be at least 2 characters.");
      return;
    }

    setEditLoading(true);
    setEditError(null);

    try {
      const res = await fetch(`/api/users/${editTargetUser.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });

      const data = await res.json();
      if (!res.ok) {
        setEditError(data.error || "Failed to update user name");
        return;
      }

      if (editTargetUser.id === user?.id) {
        await refreshUser();
      }
      setEditTargetUser(null);
      fetchUsers();
    } catch {
      setEditError("Network error while updating user.");
    } finally {
      setEditLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#27272a]">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <Users className="w-6 h-6 text-emerald-400" />
              <span>User & Role Permissions</span>
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Restricted to Owner. Public registration is closed. Manage team accounts, roles, and security access.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchUsers}
              title="Refresh Users"
              className="p-2 bg-[#121215] hover:bg-zinc-800 border border-[#27272a] rounded-xl text-zinc-300 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl text-xs font-bold transition-all shadow-sm"
            >
              <UserPlus className="w-4 h-4 stroke-[2.5]" />
              <span>Add Staff / Manager</span>
            </button>
          </div>
        </div>

        {/* Roles Reference Box */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-[#121215] border border-[#27272a] space-y-1.5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white tracking-wide uppercase">Owner</span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300 font-semibold border border-zinc-700/60">Full Control</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Access to all financial profit/loss reports, cost prices, database backups, audit logs, user management, and store settings.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#121215] border border-[#27272a] space-y-1.5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white tracking-wide uppercase">Manager (Helper)</span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300 font-semibold border border-zinc-700/60">Operations</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Can manage inventory, restock, see costs, authorize sales overrides, record expenses, void sales, and review P&L reports.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#121215] border border-[#27272a] space-y-1.5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-white tracking-wide uppercase">Shop Staff</span>
              <span className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-300 font-semibold border border-zinc-700/60">Point of Sale</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Can record sales and view inventory needed for selling. Wholesale cost prices and financial profit figures are strictly hidden.
            </p>
          </div>
        </div>

        {/* Users Table */}
        <div className="bg-[#121215] border border-[#27272a] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#141417] text-zinc-400 uppercase tracking-wider font-semibold border-b border-[#27272a]">
                <tr>
                  <th className="py-3 px-4">Username</th>
                  <th className="py-3 px-4">Full Name</th>
                  <th className="py-3 px-4">Assigned Role</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4">Last Login</th>
                  <th className="py-3 px-4">Account Created</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272a] text-zinc-200">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-zinc-500">
                      Loading user accounts...
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-zinc-900/50 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-white">
                        @{u.username}
                      </td>
                      <td className="py-3 px-4 text-zinc-300">
                        {u.name}
                        {u.id === user?.id && (
                          <span className="ml-2 text-[10px] text-emerald-400 font-semibold italic">(You)</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-800 text-zinc-300 border border-zinc-700/60">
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
                      <td className="py-3 px-4 text-zinc-400 whitespace-nowrap">
                        {formatDate(u.lastLoginAt, true)}
                      </td>
                      <td className="py-3 px-4 text-zinc-400 whitespace-nowrap">
                        {formatDate(u.createdAt, false)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setEditTargetUser(u);
                              setEditUserName(u.name);
                              setEditError(null);
                            }}
                            title="Edit user display name"
                            className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white rounded-lg transition-colors border border-zinc-700/60"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => {
                              setResetTargetUser(u);
                              setResetPasswordVal("");
                              setResetError(null);
                            }}
                            title="Reset user password"
                            className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg transition-colors border border-zinc-700/60"
                          >
                            <Key className="w-3.5 h-3.5" />
                          </button>

                          {u.id !== user?.id && (
                            <button
                              onClick={() => toggleUserStatus(u)}
                              className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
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
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col">
            <div className="p-4 border-b border-[#27272a] flex items-center justify-between bg-[#141417]">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">Create New User Account</h3>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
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
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Username (Unique handle) *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. kasun2, bandara"
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Full Name / Display Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kasun Fernando"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Assigned Security Role *
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as any)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="STAFF">SHOP STAFF (Record sales, view stock only)</option>
                  <option value="MANAGER">STORE MANAGER (Inventory, costs, expenses, reports)</option>
                  <option value="OWNER">OWNER (Full system administration)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Initial Password (Minimum 6 characters) *
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={createLoading}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createLoading}
                  className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black rounded-xl text-xs font-bold transition-all shadow-sm"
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
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Key className="w-5 h-5 text-emerald-400" />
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
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Enter New Password
                </label>
                <input
                  type="password"
                  required
                  autoFocus
                  placeholder="••••••••••••"
                  value={resetPasswordVal}
                  onChange={(e) => setResetPasswordVal(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setResetTargetUser(null)}
                  disabled={resetLoading}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={resetLoading}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black rounded-xl text-xs font-bold transition-all shadow-sm"
                >
                  {resetLoading ? "Saving..." : "Set New Password"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Edit User Display Name Modal */}
      {editTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <User className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">
                  Edit Name: @{editTargetUser.username}
                </h3>
              </div>
              <button
                onClick={() => setEditTargetUser(null)}
                className="text-zinc-400 hover:text-white p-1 rounded-lg hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{editError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEditUser} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Full Display Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Tharusha Perera"
                  value={editUserName}
                  onChange={(e) => setEditUserName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditTargetUser(null)}
                  disabled={editLoading}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editLoading || !editUserName.trim()}
                  className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{editLoading ? "Saving..." : "Save Name"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

