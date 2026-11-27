"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import { formatCurrency, formatDate } from "@/lib/formatters";
import {
  DollarSign,
  Plus,
  Search,
  Filter,
  Download,
  Receipt,
  AlertCircle,
  RefreshCw,
  X,
  TrendingDown,
} from "lucide-react";

export default function ExpensesPage() {
  const { user, permissions, settings, loading: authLoading } = useAuth();
  const router = useRouter();

  const [expenses, setExpenses] = useState<any[]>([]);
  const [totalAmount, setTotalAmount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState("SUPPLIES");
  const [type, setType] = useState<"EXPENSE" | "CASH_OUTFLOW" | "CASH_INFLOW">("EXPENSE");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [receiptRef, setReceiptRef] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const fetchExpenses = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (categoryFilter !== "ALL") params.set("category", categoryFilter);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);

      const res = await fetch(`/api/expenses?${params.toString()}`);
      const data = await res.json();

      if (data.expenses) {
        setExpenses(data.expenses);
        setTotalAmount(data.totalAmount);
      }
    } catch (err) {
      console.error("Fetch expenses error:", err);
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, startDate, endDate]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    } else if (user) {
      fetchExpenses();
    }
  }, [user, authLoading, router, fetchExpenses]);

  const currency = settings?.currency || "Rs.";
  const canRecord = Boolean(permissions?.canRecordExpenses);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const amt = parseFloat(amount);
    if (isNaN(amt) || amt <= 0) {
      setFormError("Please enter a valid expense amount greater than zero.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amt,
          date,
          category,
          type,
          paymentMethod,
          receiptRef: receiptRef.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Failed to record expense");
        return;
      }

      setShowAddModal(false);
      setAmount("");
      setReceiptRef("");
      setNotes("");
      fetchExpenses();
    } catch {
      setFormError("Network error while recording expense.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleVoidExpense = async (id: string) => {
    const reason = prompt("Enter a reason for voiding this expense:");
    if (!reason || !reason.trim()) return;

    try {
      const res = await fetch(`/api/expenses/${id}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      if (res.ok) fetchExpenses();
    } catch (err) {
      console.error("Void error:", err);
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
              <DollarSign className="w-6 h-6 text-emerald-400" />
              <span>Business Expenses & Cash Movements</span>
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Record shop running costs, rent, utilities, transport, and cash draws to keep profit calculations accurate.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchExpenses}
              title="Refresh Expenses"
              className="p-2 bg-[#121215] hover:bg-zinc-800 border border-[#27272a] rounded-xl text-zinc-300 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            {permissions?.canExportReports && (
              <a
                href="/api/reports/export?type=expenses"
                download
                className="flex items-center gap-1.5 px-3 py-2 bg-[#121215] hover:bg-zinc-800 border border-[#27272a] text-zinc-300 rounded-xl text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-zinc-400" />
                <span>Export CSV</span>
              </a>
            )}

            {canRecord && (
              <button
                onClick={() => setShowAddModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl text-xs font-bold transition-all shadow-sm"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Record Expense</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Strip */}
        <div className="bg-[#121215] border border-[#27272a] rounded-2xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400 font-medium">Filter Category:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-[#09090b] border border-zinc-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Categories</option>
              <option value="RENT">Rent</option>
              <option value="UTILITIES">Utilities (Electricity, Water)</option>
              <option value="SALARIES_WAGES">Salaries & Wages</option>
              <option value="SUPPLIES">Shop Supplies & Packaging</option>
              <option value="INVENTORY_PURCHASE">Inventory Purchase</option>
              <option value="TRANSPORT">Transport & Delivery</option>
              <option value="MAINTENANCE">Maintenance & Repairs</option>
              <option value="TAXES_FEES">Taxes & Fees</option>
              <option value="CASH_DRAW">Cash Draw / Owner Drawing</option>
              <option value="MISCELLANEOUS">Miscellaneous</option>
            </select>
          </div>

          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span>Date Range:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2 py-1 bg-[#09090b] border border-zinc-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
            >
            </input>
            <span>to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2 py-1 bg-[#09090b] border border-zinc-700 rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Summary Card */}
        <div className="p-4 rounded-2xl bg-[#121215] border border-[#27272a] flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
              <TrendingDown className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs text-zinc-400">Total Active Outflows in View</div>
              <div className="text-xl font-bold text-white font-mono">
                {formatCurrency(totalAmount, currency)}
              </div>
            </div>
          </div>
          <div className="text-xs text-zinc-400 font-mono">
            {expenses.length} record(s)
          </div>
        </div>

        {/* Expenses Table */}
        <div className="bg-[#121215] border border-[#27272a] rounded-2xl overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#141417] text-zinc-400 uppercase tracking-wider font-semibold border-b border-[#27272a]">
                <tr>
                  <th className="py-3 px-4">Expense #</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 px-4">Receipt Ref</th>
                  <th className="py-3 px-4">Notes</th>
                  <th className="py-3 px-4">Recorded By</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272a] text-zinc-200">
                {loading ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-slate-400">
                      Loading expense records...
                    </td>
                  </tr>
                ) : expenses.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-zinc-500">
                      No expense records found.
                    </td>
                  </tr>
                ) : (
                  expenses.map((e) => (
                    <tr key={e.id} className="hover:bg-zinc-900/50 transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-zinc-200">
                        {e.expenseNumber}
                      </td>
                      <td className="py-3 px-4 text-zinc-400 whitespace-nowrap">
                        {formatDate(e.date, false)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-zinc-800 text-zinc-300 border border-zinc-700/60">
                          {e.category.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[10px] text-zinc-400">
                        {e.type}
                      </td>
                      <td className="py-3 px-4 text-zinc-300 font-mono">
                        {e.paymentMethod}
                      </td>
                      <td className="py-3 px-4 text-zinc-400 font-mono">
                        {e.receiptRef || "-"}
                      </td>
                      <td className="py-3 px-4 text-zinc-300 max-w-xs truncate">
                        {e.notes || "-"}
                      </td>
                      <td className="py-3 px-4 text-zinc-400">
                        {e.createdBy?.name || "System"}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-rose-400">
                        -{formatCurrency(e.amount, currency)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canRecord && (
                          <button
                            onClick={() => handleVoidExpense(e.id)}
                            title="Void expense entry"
                            className="text-zinc-500 hover:text-rose-400 p-1 text-[11px]"
                          >
                            Void
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Record Expense Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col">
            <div className="p-4 border-b border-[#27272a] flex items-center justify-between bg-[#141417]">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-emerald-400" />
                <h3 className="text-sm font-bold text-white">Record Expense / Cash Outflow</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateExpense} className="p-5 space-y-4">
              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Amount & Date */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Amount ({currency}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    autoFocus
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="e.g. 1500.00"
                    className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Expense Category *
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                >
                  <option value="RENT">Rent (Shop Premises)</option>
                  <option value="UTILITIES">Utilities (Electricity, Water, Phone)</option>
                  <option value="SALARIES_WAGES">Salaries & Staff Wages</option>
                  <option value="SUPPLIES">Shop Supplies & Packaging</option>
                  <option value="INVENTORY_PURCHASE">Inventory Purchase</option>
                  <option value="TRANSPORT">Transport & Delivery</option>
                  <option value="MAINTENANCE">Maintenance & Repairs</option>
                  <option value="TAXES_FEES">Taxes & Local Authority Fees</option>
                  <option value="CASH_DRAW">Cash Draw / Owner Drawing</option>
                  <option value="MISCELLANEOUS">Miscellaneous / Other</option>
                </select>
              </div>

              {/* Outflow Type & Payment Method */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Outflow Type
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as any)}
                    className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="EXPENSE">Operating Expense</option>
                    <option value="CASH_OUTFLOW">Cash Draw / Withdrawal</option>
                    <option value="CASH_INFLOW">Cash Inflow / Addition</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Paid via
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="CASH">Cash</option>
                    <option value="CARD">Card</option>
                    <option value="BANK_TRANSFER">Bank Transfer</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
              </div>

              {/* Receipt Ref & Notes */}
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Receipt / Bill # (Optional)
                </label>
                <input
                  type="text"
                  value={receiptRef}
                  onChange={(e) => setReceiptRef(e.target.value)}
                  placeholder="e.g. BILL-9921"
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1">
                  Notes / Description (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Purchase of 500 carrier bags for checkout"
                  className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  disabled={submitting}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black rounded-xl text-xs font-bold transition-all shadow-sm"
                >
                  {submitting ? "Saving..." : "Save Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

