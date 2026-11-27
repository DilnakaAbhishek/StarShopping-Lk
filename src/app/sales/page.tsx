"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import { formatCurrency, formatDate } from "@/lib/formatters";
import {
  Receipt,
  Search,
  Eye,
  AlertOctagon,
  Download,
  AlertCircle,
  RefreshCw,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import ReceiptModal from "@/components/ReceiptModal";

export default function SalesHistoryPage() {
  const { user, permissions, settings, loading: authLoading } = useAuth();
  const router = useRouter();

  const [sales, setSales] = useState<any[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(true);

  // Expanded row tracking
  const [expandedSaleId, setExpandedSaleId] = useState<string | null>(null);

  // Modals
  const [selectedReceiptSale, setSelectedReceiptSale] = useState<any | null>(null);
  const [voidingSale, setVoidingSale] = useState<any | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voidLoading, setVoidLoading] = useState(false);
  const [voidError, setVoidError] = useState<string | null>(null);

  const fetchSales = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({
        page: String(page),
        limit: "25",
      });
      if (status !== "ALL") params.set("status", status);
      if (search.trim()) params.set("search", search.trim());
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);

      const res = await fetch(`/api/sales?${params.toString()}`);
      const data = await res.json();

      if (data.sales) {
        setSales(data.sales);
        setTotalCount(data.totalCount);
        setTotalPages(data.totalPages);
      }
    } catch (err) {
      console.error("Fetch sales error:", err);
    } finally {
      setLoading(false);
    }
  }, [page, status, search, startDate, endDate]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    } else if (user) {
      fetchSales();
    }
  }, [user, authLoading, router, fetchSales]);

  const currency = settings?.currency || "Rs.";
  const canVoid = Boolean(permissions?.canVoidSale);
  const isPrivileged = Boolean(permissions?.canViewFinancials);

  const handleVoidSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidReason.trim()) {
      setVoidError("A reason is required to void this transaction.");
      return;
    }

    setVoidLoading(true);
    setVoidError(null);

    try {
      const res = await fetch(`/api/sales/${voidingSale.id}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: voidReason.trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        setVoidError(data.error || "Failed to void sale");
        return;
      }

      setVoidingSale(null);
      setVoidReason("");
      fetchSales();
    } catch {
      setVoidError("Network error attempting to void sale.");
    } finally {
      setVoidLoading(false);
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
              <Receipt className="w-6 h-6 text-emerald-400" />
              <span>Sales Invoices & History</span>
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Complete transaction record. Completed sales are preserved; voids retain full audit trail.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchSales}
              title="Refresh Sales"
              className="p-2 bg-[#121215] hover:bg-zinc-800 border border-[#27272a] rounded-xl text-zinc-300 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            {permissions?.canExportReports && (
              <a
                href="/api/reports/export?type=sales"
                download
                className="flex items-center gap-1.5 px-3 py-2 bg-[#121215] hover:bg-zinc-800 border border-[#27272a] text-zinc-300 rounded-xl text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-zinc-400" />
                <span>Export CSV</span>
              </a>
            )}
          </div>
        </div>

        {/* Filter Strip */}
        <div className="bg-[#121215] border border-[#27272a] rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
            {["ALL", "COMPLETED", "VOIDED"].map((s) => (
              <button
                key={s}
                onClick={() => {
                  setStatus(s);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
                  status === s
                    ? "bg-zinc-200 text-black font-semibold"
                    : "bg-[#09090b] text-zinc-400 hover:text-white border border-zinc-800"
                }`}
              >
                {s === "ALL" ? "All Sales" : s === "COMPLETED" ? "Paid Sales" : "Voided Sales"}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-48">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-500">
                <Search className="w-3.5 h-3.5" />
              </div>
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Invoice #..."
                className="w-full pl-9 pr-3 py-1.5 bg-[#09090b] border border-zinc-700 rounded-lg text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center gap-1 text-xs text-zinc-400">
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setPage(1);
                }}
                className="px-2 py-1 bg-[#09090b] border border-zinc-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
              />
              <span>to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setPage(1);
                }}
                className="px-2 py-1 bg-[#09090b] border border-zinc-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Sales Table */}
        <div className="bg-[#121215] border border-[#27272a] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#141417] text-zinc-400 uppercase tracking-wider font-semibold border-b border-[#27272a]">
                <tr>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Cashier</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4 text-right">Subtotal</th>
                  <th className="py-3 px-4 text-right">Discount</th>
                  <th className="py-3 px-4 text-right">Net Charged</th>
                  {isPrivileged && (
                    <th className="py-3 px-4 text-right">Gross Profit</th>
                  )}
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272a] text-zinc-200">
                {loading ? (
                  <tr>
                    <td colSpan={isPrivileged ? 11 : 10} className="py-12 text-center text-zinc-500">
                      Loading sales transactions...
                    </td>
                  </tr>
                ) : sales.length === 0 ? (
                  <tr>
                    <td colSpan={isPrivileged ? 11 : 10} className="py-12 text-center text-zinc-500">
                      No sales found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  sales.map((sale) => {
                    const isExpanded = expandedSaleId === sale.id;

                    return (
                      <React.Fragment key={sale.id}>
                        <tr className="hover:bg-zinc-900/50 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-white">
                            <button
                              onClick={() => setExpandedSaleId(isExpanded ? null : sale.id)}
                              className="flex items-center gap-1 hover:underline text-left"
                            >
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                              )}
                              <span>{sale.saleNumber}</span>
                            </button>
                          </td>
                          <td className="py-3 px-4 text-zinc-400 whitespace-nowrap">
                            {formatDate(sale.createdAt, true)}
                          </td>
                          <td className="py-3 px-4 text-zinc-300">
                            {sale.createdBy?.name || "System"}
                          </td>
                          <td className="py-3 px-4 text-zinc-300 font-mono">
                            {sale.items?.length || 1} item(s)
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-2 py-0.5 rounded text-[10px] bg-zinc-800 border border-zinc-700/60 font-semibold text-zinc-300">
                              {sale.paymentMethod}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-zinc-400">
                            {formatCurrency(sale.subtotal, currency)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono text-rose-400">
                            {sale.totalDiscount > 0
                              ? `-${formatCurrency(sale.totalDiscount, currency)}`
                              : "-"}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-white">
                            {formatCurrency(sale.totalAmount, currency)}
                          </td>
                          {isPrivileged && (
                            <td className="py-3 px-4 text-right font-mono font-bold text-emerald-400">
                              {formatCurrency(sale.grossProfit, currency)}
                            </td>
                          )}
                          <td className="py-3 px-4 text-center">
                            {sale.status === "COMPLETED" ? (
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                                COMPLETED
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30">
                                VOIDED
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => setSelectedReceiptSale(sale)}
                                title="View & Print Receipt"
                                className="p-1.5 bg-zinc-800 hover:bg-zinc-700 hover:text-white text-zinc-300 rounded-lg transition-colors border border-zinc-700/50"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              {canVoid && sale.status === "COMPLETED" && (
                                <button
                                  onClick={() => {
                                    setVoidingSale(sale);
                                    setVoidReason("");
                                    setVoidError(null);
                                  }}
                                  title="Void transaction and restore stock"
                                  className="px-2 py-1 bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white rounded-lg text-[11px] font-semibold border border-rose-500/30 transition-colors"
                                >
                                  Void
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>

                        {/* Expanded Line Items Detail */}
                        {isExpanded && (
                          <tr className="bg-[#09090b]">
                            <td colSpan={isPrivileged ? 11 : 10} className="p-4">
                              <div className="bg-[#141417] border border-[#27272a] rounded-xl p-3 space-y-2">
                                <div className="text-xs font-semibold text-zinc-300 border-b border-[#27272a] pb-1.5 flex items-center justify-between">
                                  <span>Itemized Line Breakdown ({sale.items?.length} items)</span>
                                  {sale.status === "VOIDED" && (
                                    <span className="text-rose-400 text-[11px] font-normal italic">
                                      Voided on {formatDate(sale.voidedAt)}: {sale.voidReason}
                                    </span>
                                  )}
                                </div>
                                <div className="space-y-1">
                                  {sale.items?.map((item: any) => {
                                    const hasPriceMod =
                                      item.originalPrice &&
                                      Math.abs(item.unitPrice - item.originalPrice) > 0.01;

                                    return (
                                      <div
                                        key={item.id}
                                        className="flex items-center justify-between text-xs py-1 border-b border-zinc-800/40 last:border-0"
                                      >
                                        <div>
                                          <span className="font-medium text-white">
                                            {item.productName}
                                          </span>
                                          <span className="text-zinc-400 text-[11px] ml-2 font-mono">
                                            ({item.quantity} x {formatCurrency(item.unitPrice, currency)})
                                            {hasPriceMod && (
                                              <span className="text-amber-400 ml-1">
                                                [Adjusted from {formatCurrency(item.originalPrice, currency)}]
                                              </span>
                                            )}
                                          </span>
                                        </div>
                                        <div className="flex items-center gap-4">
                                          {isPrivileged && (
                                            <span className="text-zinc-400 text-[11px] font-mono">
                                              COGS: {formatCurrency(item.totalCost, currency)}{" "}
                                              {item.isCostEstimated && (
                                                <span className="text-amber-400">(est)</span>
                                              )}
                                            </span>
                                          )}
                                          <span className="font-bold text-white font-mono">
                                            {formatCurrency(item.subtotal, currency)}
                                          </span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="p-3 border-t border-[#27272a] bg-[#141417] flex items-center justify-between text-xs text-zinc-400">
              <div>
                Showing page {page} of {totalPages} ({totalCount} total sales)
              </div>
              <div className="flex gap-1.5">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 rounded-lg border border-zinc-700 text-zinc-200 disabled:opacity-40 transition-colors"
                >
                  Previous
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 rounded-lg border border-zinc-700 text-zinc-200 disabled:opacity-40 transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Receipt Modal */}
      {selectedReceiptSale && (
        <ReceiptModal
          sale={selectedReceiptSale}
          currency={currency}
          businessName={settings?.businessName || "startshopping"}
          receiptFooter={settings?.receiptFooter}
          onClose={() => setSelectedReceiptSale(null)}
        />
      )}

      {/* Void Confirmation Modal */}
      {voidingSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl p-5 space-y-4">
            <div className="flex items-center gap-2.5 text-rose-400">
              <AlertOctagon className="w-6 h-6 shrink-0" />
              <div>
                <h3 className="text-base font-bold text-white">Void Sale Transaction</h3>
                <p className="text-xs text-zinc-400 font-mono">{voidingSale.saleNumber}</p>
              </div>
            </div>

            <p className="text-xs text-zinc-300 leading-relaxed">
              Voiding this sale will restore{" "}
              <strong className="text-white">{voidingSale.items?.length || 1} line item(s)</strong> back
              into active inventory and mark the invoice as VOIDED. Transaction records are preserved in audit history.
            </p>

            {voidError && (
              <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{voidError}</span>
              </div>
            )}

            <form onSubmit={handleVoidSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Reason for Voiding * (Required for Audit Trail)
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="e.g. Customer returned items / Cashier entered incorrect quantity"
                  value={voidReason}
                  onChange={(e) => setVoidReason(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={voidLoading}
                  onClick={() => setVoidingSale(null)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={voidLoading}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all shadow-sm"
                >
                  {voidLoading ? "Voiding & Restoring Stock..." : "Confirm Void"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

