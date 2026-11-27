"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import { formatDate } from "@/lib/formatters";
import {
  ShieldCheck,
  Search,
  Filter,
  RefreshCw,
  AlertCircle,
  FileText,
} from "lucide-react";

export default function AuditTrailPage() {
  const { user, permissions, loading: authLoading } = useAuth();
  const router = useRouter();

  const [logs, setLogs] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [actionFilter, setActionFilter] = useState("ALL");
  const [entityFilter, setEntityFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);

  const fetchAuditLogs = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        limit: "30",
      });
      if (actionFilter !== "ALL") params.set("action", actionFilter);
      if (entityFilter !== "ALL") params.set("entityType", entityFilter);

      const res = await fetch(`/api/audit-logs?${params.toString()}`);
      const data = await res.json();
      if (data.logs) {
        setLogs(data.logs);
        setTotalCount(data.totalCount);
        setTotalPages(data.totalPages);
      }
    } catch (err) {
      console.error("Fetch audit logs error:", err);
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter, entityFilter]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    } else if (user && !permissions?.canViewAuditLogs) {
      router.push("/");
    } else if (user) {
      fetchAuditLogs();
    }
  }, [user, permissions, authLoading, router, fetchAuditLogs]);

  const getActionColor = (action: string) => {
    if (action.includes("FAILED") || action.includes("VOID") || action.includes("DISABLE")) {
      return "bg-rose-500/15 text-rose-300 border-rose-500/30";
    }
    if (action.includes("RESTOCK") || action.includes("CREATE") || action.includes("SUCCESS")) {
      return "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
    }
    if (action.includes("ADJUSTMENT") || action.includes("OVERRIDE")) {
      return "bg-amber-500/15 text-amber-300 border-amber-500/30";
    }
    return "bg-cyan-500/15 text-cyan-300 border-cyan-500/30";
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#1c2230]">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-emerald-400" />
              <span>Security & Transaction Audit Trail</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Immutable log of logins, price modifications, voids, inventory adjustments, and user changes.
            </p>
          </div>

          <button
            onClick={fetchAuditLogs}
            title="Refresh Audit Logs"
            className="p-2 bg-[#121622] hover:bg-[#1a2130] border border-[#242c3d] rounded-lg text-slate-300 transition-colors self-start sm:self-auto"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        {/* Filter Strip */}
        <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl p-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-medium">Entity:</span>
            <select
              value={entityFilter}
              onChange={(e) => {
                setEntityFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 bg-[#080a0f] border border-[#242c3d] rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Entities</option>
              <option value="SALE">Sales & Invoices</option>
              <option value="STOCK">Stock Movements</option>
              <option value="PRODUCT">Product Catalog</option>
              <option value="EXPENSE">Expenses</option>
              <option value="USER">User & Auth</option>
              <option value="SYSTEM">System & Backups</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-400 font-medium">Specific Action:</span>
            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 bg-[#080a0f] border border-[#242c3d] rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Actions</option>
              <option value="LOGIN_SUCCESS">Login Success</option>
              <option value="LOGIN_FAILED">Login Failed</option>
              <option value="SALE_CREATE">Sale Created</option>
              <option value="SALE_VOID">Sale Voided</option>
              <option value="STOCK_RESTOCK">Stock Restocked</option>
              <option value="STOCK_ADJUSTMENT">Stock Adjusted</option>
              <option value="PRODUCT_CREATE">Product Created</option>
              <option value="PRODUCT_UPDATE">Product Updated</option>
              <option value="EXPENSE_CREATE">Expense Recorded</option>
              <option value="EXPENSE_VOID">Expense Voided</option>
              <option value="USER_CREATE">User Created</option>
              <option value="USER_UPDATE">User Updated</option>
              <option value="USER_DISABLE">User Disabled</option>
              <option value="BACKUP_EXPORT">Backup Exported</option>
              <option value="BACKUP_RESTORE">Backup Restored</option>
            </select>
          </div>
        </div>

        {/* Audit Log Table */}
        <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#141924] text-slate-400 border-b border-[#1c2230]">
                <tr>
                  <th className="py-3 px-4 font-medium">Timestamp</th>
                  <th className="py-3 px-4 font-medium">Action</th>
                  <th className="py-3 px-4 font-medium">User Account</th>
                  <th className="py-3 px-4 font-medium">Event Details</th>
                  <th className="py-3 px-4 font-medium">IP Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1c2230] text-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-400">
                      Loading audit records...
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-12 text-center text-slate-500">
                      No audit records found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#141926]/50 transition-colors">
                      <td className="py-3 px-4 text-slate-400 font-mono whitespace-nowrap">
                        {formatDate(log.createdAt, true)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold border ${getActionColor(
                            log.action
                          )}`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {log.user ? (
                          <div>
                            <span className="font-semibold text-white">{log.user.name}</span>
                            <span className="text-[10px] text-slate-400 block font-mono">
                              @{log.user.username} ({log.user.role})
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-500 font-mono">System / Unauthenticated</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-300 max-w-lg leading-relaxed">
                        {log.details}
                      </td>
                      <td className="py-3 px-4 text-slate-500 font-mono text-[10px] whitespace-nowrap">
                        {log.ipAddress || "-"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="p-3 border-t border-[#1c2230] bg-[#121622] flex items-center justify-between text-xs text-slate-400">
              <div>
                Showing page {page} of {totalPages} ({totalCount} total audit events)
              </div>
              <div className="flex gap-1.5">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 bg-[#1a2130] rounded border border-[#242c3d] text-slate-200 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1 bg-[#1a2130] rounded border border-[#242c3d] text-slate-200 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

