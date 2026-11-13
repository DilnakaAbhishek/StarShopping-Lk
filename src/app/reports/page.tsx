"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import { formatCurrency, formatDate } from "@/lib/formatters";
import {
  BarChart3,
  Receipt,
  DollarSign,
  Download,
  Printer,
  Plus,
  Eye,
  RefreshCw,
  X,
  AlertCircle,
  AlertOctagon,
  TrendingUp,
  TrendingDown,
  Package,
} from "lucide-react";
import ReceiptModal from "@/components/ReceiptModal";

export default function FinancesAndReportsPage() {
  const { user, permissions, settings, loading: authLoading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<"pl" | "sales" | "expenses">("pl");
  const [period, setPeriod] = useState<"today" | "yesterday" | "this_week" | "this_month">("today");
  const [reportData, setReportData] = useState<any | null>(null);
  const [salesList, setSalesList] = useState<any[]>([]);
  const [expensesList, setExpensesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Modals
  const [selectedReceiptSale, setSelectedReceiptSale] = useState<any | null>(null);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseCategory, setExpenseCategory] = useState("SUPPLIES");
  const [expenseNotes, setExpenseNotes] = useState("");
  const [expenseLoading, setExpenseLoading] = useState(false);

  // Void Sale Modal
  const [voidingSale, setVoidingSale] = useState<any | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voidLoading, setVoidLoading] = useState(false);

  const currency = settings?.currency || "Rs.";
  const canVoid = Boolean(permissions?.canVoidSale);
  const canRecordExpense = Boolean(permissions?.canRecordExpenses);

  const loadFinancialData = useCallback(async () => {
    try {
      setLoading(true);
      const [repRes, salesRes, expRes] = await Promise.all([
        fetch(`/api/reports/summary?period=${period}`).then((r) => r.json()),
        fetch("/api/sales?limit=50").then((r) => r.json()),
        fetch("/api/expenses?limit=50").then((r) => r.json()),
      ]);

      if (repRes.summary) setReportData(repRes);
      if (salesRes.sales) setSalesList(salesRes.sales);
      if (expRes.expenses) setExpensesList(expRes.expenses);
    } catch (err) {
      console.error("Finance fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [period]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    } else if (user && !permissions?.canViewFinancials) {
      router.push("/");
    } else if (user) {
      loadFinancialData();
    }
  }, [user, permissions, authLoading, router, loadFinancialData]);

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(expenseAmount);
    if (isNaN(amt) || amt <= 0) return;

    setExpenseLoading(true);
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amt,
          category: expenseCategory,
          type: "EXPENSE",
          paymentMethod: "CASH",
          notes: expenseNotes.trim() || undefined,
        }),
      });

      if (res.ok) {
        setShowExpenseModal(false);
        setExpenseAmount("");
        setExpenseNotes("");
        loadFinancialData();
      }
    } finally {
      setExpenseLoading(false);
    }
  };

  const handleVoidSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidReason.trim() || !voidingSale) return;

    setVoidLoading(true);
    try {
      const res = await fetch(`/api/sales/${voidingSale.id}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: voidReason.trim() }),
      });

      if (res.ok) {
        setVoidingSale(null);
        setVoidReason("");
        loadFinancialData();
      }
    } finally {
      setVoidLoading(false);
    }
  };

  const summary = reportData?.summary;

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      <Navbar />

      <main className="max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6 flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <BarChart3 className="w-7 h-7 text-emerald-400" />
              <span>Finances & Sales History</span>
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Review daily profit, past invoices, and record shop expenses.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={loadFinancialData}
              title="Refresh"
              className="p-2.5 rounded-xl bg-[#141417] hover:bg-zinc-800 border border-[#27272a] text-zinc-400 hover:text-white transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <a
              href="/api/reports/export?type=sales"
              download
              className="flex items-center gap-2 px-3.5 py-2.5 bg-[#141417] hover:bg-zinc-800 border border-[#27272a] text-zinc-200 rounded-xl text-sm font-medium transition-colors"
            >
              <Download className="w-4 h-4 text-zinc-400" />
              <span>Export CSV</span>
            </a>
          </div>
        </div>

        {/* 3 Unified Tabs */}
        <div className="flex items-center gap-3 sm:gap-4 border-b border-zinc-800/80 pb-3.5 overflow-x-auto">
          <button
            onClick={() => setActiveTab("pl")}
            className={`px-5 py-2.5 rounded-xl text-sm sm:text-base font-semibold transition-all whitespace-nowrap ${
              activeTab === "pl"
                ? "bg-zinc-200 text-black shadow-sm"
                : "text-zinc-400 hover:text-white hover:bg-zinc-800/50"
            }`}
          >
            Profit & Loss Summary
          </button>
          <button
            onClick={() => setActiveTab("sales")}
            className={`px-5 py-2.5 rounded-xl text-sm sm:text-base font-semibold transition-all whitespace-nowrap ${
              activeTab === "sales"
                ? "bg-zinc-200 text-black shadow-sm"
                : "text-zinc-400 hover:text-white hover:bg-zinc-800/50"
            }`}
          >
            Sales Invoices ({salesList.length})
          </button>
          <button
            onClick={() => setActiveTab("expenses")}
            className={`px-5 py-2.5 rounded-xl text-sm sm:text-base font-semibold transition-all whitespace-nowrap ${
              activeTab === "expenses"
                ? "bg-zinc-200 text-black shadow-sm"
                : "text-zinc-400 hover:text-white hover:bg-zinc-800/50"
            }`}
          >
            Shop Expenses ({expensesList.length})
          </button>
        </div>

        {/* TAB 1: P&L Statement */}
        {activeTab === "pl" && (
          <div className="space-y-6">
            {/* Period selector */}
            <div className="flex items-center gap-2">
              {[
                { id: "today", label: "Today" },
                { id: "yesterday", label: "Yesterday" },
                { id: "this_week", label: "This Week" },
                { id: "this_month", label: "This Month" },
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPeriod(p.id as any)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                    period === p.id
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 font-semibold"
                      : "bg-[#141417] text-zinc-400 hover:text-white border border-[#27272a]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Color Guide & Key */}
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold px-4 py-2.5 bg-[#121215] border border-[#27272a] rounded-xl text-zinc-300">
              <span className="text-zinc-500 uppercase tracking-wider text-[11px]">Color Guide:</span>
              <span className="flex items-center gap-1.5 text-sky-400">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400" />
                Blue = Sales Revenue
              </span>
              <span className="flex items-center gap-1.5 text-amber-400">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                Amber = Stock Purchase Cost
              </span>
              <span className="flex items-center gap-1.5 text-emerald-400">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                Green = Profit
              </span>
              <span className="flex items-center gap-1.5 text-rose-400">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                Red = Shop Expenses
              </span>
            </div>

            {/* 4 Distinct Financial Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* 1. Sales Revenue -> Blue / Sky */}
              <div className="p-5 rounded-2xl bg-gradient-to-b from-sky-500/10 via-[#121215] to-[#121215] border border-sky-500/25 shadow-lg">
                <div className="flex items-center justify-between text-sky-400 text-sm font-semibold">
                  <span>Sales Revenue</span>
                  <div className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
                    <DollarSign className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-white mt-2.5">
                  {formatCurrency(summary?.salesRevenue || 0, currency)}
                </div>
                <div className="text-xs text-sky-300/80 mt-1.5">
                  {summary?.completedSalesCount || 0} sales completed
                </div>
              </div>

              {/* 2. Cost of Goods Sold -> Warm Amber */}
              <div className="p-5 rounded-2xl bg-gradient-to-b from-amber-500/10 via-[#121215] to-[#121215] border border-amber-500/25 shadow-lg">
                <div className="flex items-center justify-between text-amber-400 text-sm font-semibold">
                  <span>Stock Purchase Cost</span>
                  <div className="w-8 h-8 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                    <Package className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-amber-400 mt-2.5">
                  {formatCurrency(summary?.cogs || 0, currency)}
                </div>
                <div className="text-xs text-amber-300/80 mt-1.5">
                  Wholesale cost of goods sold
                </div>
              </div>

              {/* 3. Gross Profit -> Vibrant Green */}
              <div className="p-5 rounded-2xl bg-gradient-to-b from-emerald-500/10 via-[#121215] to-[#121215] border border-emerald-500/25 shadow-lg">
                <div className="flex items-center justify-between text-emerald-400 text-sm font-semibold">
                  <span>Gross Profit</span>
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <TrendingUp className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-emerald-400 mt-2.5">
                  {formatCurrency(summary?.grossProfit || 0, currency)}
                </div>
                <div className="text-xs text-emerald-300/80 mt-1.5">
                  Margin: {summary?.grossMarginPercent?.toFixed(1) || 0}%
                </div>
              </div>

              {/* 4. Operating Expenses -> Rose / Red */}
              <div className="p-5 rounded-2xl bg-gradient-to-b from-rose-500/10 via-[#121215] to-[#121215] border border-rose-500/25 shadow-lg">
                <div className="flex items-center justify-between text-rose-400 text-sm font-semibold">
                  <span>Shop Expenses</span>
                  <div className="w-8 h-8 rounded-lg bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
                    <TrendingDown className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-rose-400 mt-2.5">
                  {formatCurrency(summary?.operatingExpenses || 0, currency)}
                </div>
                <div className="text-xs text-rose-300/80 mt-1.5">
                  Rent, utilities, shop bills
                </div>
              </div>
            </div>

            {/* Clear Color-Coded Profit & Loss Statement */}
            <div className="p-6 rounded-2xl bg-[#121215] border border-[#27272a] space-y-4 font-mono text-base shadow-xl">
              <div className="flex items-center justify-between text-zinc-300 border-b border-zinc-800/80 pb-3">
                <span className="flex items-center gap-2.5 text-sky-400 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-400 inline-block" />
                  Revenue from Sales (Incoming)
                </span>
                <span className="text-white font-bold text-lg">
                  +{formatCurrency(summary?.salesRevenue, currency)}
                </span>
              </div>

              <div className="flex items-center justify-between text-zinc-300 border-b border-zinc-800/80 pb-3">
                <span className="flex items-center gap-2.5 text-amber-400 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" />
                  Cost of Goods Sold (Wholesale Purchase Cost)
                </span>
                <span className="text-amber-400 font-bold text-lg">
                  -{formatCurrency(summary?.cogs, currency)}
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3 bg-emerald-500/10 px-4 py-2.5 rounded-xl border border-emerald-500/25">
                <span className="flex items-center gap-2.5 text-emerald-400 font-bold text-base">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
                  GROSS PROFIT (Sales minus Stock Cost)
                </span>
                <span className="text-emerald-400 font-extrabold text-xl">
                  {formatCurrency(summary?.grossProfit, currency)}
                </span>
              </div>

              <div className="flex items-center justify-between text-zinc-300 border-b border-zinc-800/80 pb-3">
                <span className="flex items-center gap-2.5 text-rose-400 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400 inline-block" />
                  Shop Operating Expenses (Rent, Bills, etc.)
                </span>
                <span className="text-rose-400 font-bold text-lg">
                  -{formatCurrency(summary?.operatingExpenses, currency)}
                </span>
              </div>

              <div
                className={`flex items-center justify-between p-4 rounded-xl border ${
                  (summary?.netProfit || 0) >= 0
                    ? "bg-gradient-to-r from-emerald-500/15 to-teal-500/10 border-emerald-500/35 text-emerald-300"
                    : "bg-rose-500/15 border-rose-500/35 text-rose-300"
                } font-bold text-xl shadow-lg`}
              >
                <span className="flex items-center gap-2.5 tracking-wide">
                  <span
                    className={`w-3.5 h-3.5 rounded-full ${
                      (summary?.netProfit || 0) >= 0 ? "bg-emerald-400" : "bg-rose-400"
                    } inline-block`}
                  />
                  NET STORE PROFIT
                </span>
                <span
                  className={
                    (summary?.netProfit || 0) >= 0
                      ? "text-emerald-400 text-2xl font-black"
                      : "text-rose-400 text-2xl font-black"
                  }
                >
                  {formatCurrency(summary?.netProfit, currency)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Sales Invoices */}
        {activeTab === "sales" && (
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-[#18181c] text-zinc-300 border-b border-[#27272a]">
                  <tr>
                    <th className="py-3.5 px-4 font-semibold">Tracking / Invoice #</th>
                    <th className="py-3.5 px-4 font-semibold">Date</th>
                    <th className="py-3.5 px-4 font-semibold">Items</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Amount</th>
                    <th className="py-3.5 px-4 font-semibold text-center">Status</th>
                    <th className="py-3.5 px-4 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-200">
                  {salesList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-16 text-center text-zinc-500 text-base">
                        No sales recorded.
                      </td>
                    </tr>
                  ) : (
                    salesList.map((sale) => (
                      <tr key={sale.id} className="hover:bg-zinc-800/30 transition-colors">
                        <td className="py-4 px-4 font-semibold text-white text-base">
                          {sale.saleNumber}
                        </td>
                        <td className="py-4 px-4 text-zinc-400 text-sm">
                          {formatDate(sale.createdAt, true)}
                        </td>
                        <td className="py-4 px-4 text-zinc-400 text-sm">
                          {sale.items?.length || 1} item(s)
                        </td>
                        <td className="py-4 px-4 text-right font-bold text-white text-base">
                          {formatCurrency(sale.totalAmount, currency)}
                        </td>
                        <td className="py-4 px-4 text-center">
                          {sale.status === "COMPLETED" ? (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-400">
                              Paid
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-400">
                              Voided
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setSelectedReceiptSale(sale)}
                              title="Receipt"
                              className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {canVoid && sale.status === "COMPLETED" && (
                              <button
                                onClick={() => setVoidingSale(sale)}
                                className="text-zinc-400 hover:text-rose-400 text-sm font-medium px-2.5 py-1 rounded hover:bg-rose-500/10 transition-colors"
                              >
                                Void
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
        )}

        {/* TAB 3: Shop Expenses */}
        {activeTab === "expenses" && (
          <div className="space-y-4">
            <div className="flex justify-end">
              {canRecordExpense && (
                <button
                  onClick={() => setShowExpenseModal(true)}
                  className="flex items-center gap-2 px-4 py-2.5 bg-zinc-200 hover:bg-white text-black text-sm font-semibold rounded-xl transition-colors"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Record Expense</span>
                </button>
              )}
            </div>

            <div className="bg-[#121215] border border-[#27272a] rounded-2xl overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#18181c] text-zinc-300 border-b border-[#27272a]">
                    <tr>
                      <th className="py-3.5 px-4 font-semibold">Expense #</th>
                      <th className="py-3.5 px-4 font-semibold">Date</th>
                      <th className="py-3.5 px-4 font-semibold">Category</th>
                      <th className="py-3.5 px-4 font-semibold">Notes</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60 text-zinc-200">
                    {expensesList.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-16 text-center text-zinc-500 text-base">
                          No expenses recorded.
                        </td>
                      </tr>
                    ) : (
                      expensesList.map((e) => (
                        <tr key={e.id} className="hover:bg-zinc-800/30 transition-colors">
                          <td className="py-4 px-4 font-mono text-zinc-300 text-sm">
                            {e.expenseNumber}
                          </td>
                          <td className="py-4 px-4 text-zinc-400 text-sm">
                            {formatDate(e.date, false)}
                          </td>
                          <td className="py-4 px-4 text-zinc-300 text-sm capitalize">
                            {e.category.replace(/_/g, " ").toLowerCase()}
                          </td>
                          <td className="py-4 px-4 text-zinc-400 text-sm">{e.notes || "-"}</td>
                          <td className="py-4 px-4 text-right font-bold text-rose-400 text-base">
                            {formatCurrency(e.amount, currency)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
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

      {/* Record Expense Modal */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3.5">
              <h3 className="text-base font-semibold text-white">Record Shop Expense</h3>
              <button
                onClick={() => setShowExpenseModal(false)}
                className="text-zinc-400 hover:text-white p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateExpense} className="space-y-4 text-sm">
              <div>
                <label className="block text-zinc-300 text-sm font-medium mb-1.5">Amount ({currency}) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  autoFocus
                  placeholder="e.g. 500"
                  value={expenseAmount}
                  onChange={(e) => setExpenseAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-zinc-300 text-sm font-medium mb-1.5">Category *</label>
                <select
                  value={expenseCategory}
                  onChange={(e) => setExpenseCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-sm focus:outline-none"
                >
                  <option value="SUPPLIES">Shop Supplies & Packaging</option>
                  <option value="RENT">Rent</option>
                  <option value="UTILITIES">Utilities (Electricity, Water)</option>
                  <option value="SALARIES_WAGES">Staff Wages</option>
                  <option value="TRANSPORT">Transport</option>
                  <option value="MISCELLANEOUS">Other / Miscellaneous</option>
                </select>
              </div>

              <div>
                <label className="block text-zinc-300 text-sm font-medium mb-1.5">Note (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Purchased packaging bags"
                  value={expenseNotes}
                  onChange={(e) => setExpenseNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-sm focus:outline-none"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowExpenseModal(false)}
                  className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-sm font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={expenseLoading}
                  className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-semibold rounded-xl text-sm transition-colors"
                >
                  {expenseLoading ? "Saving..." : "Save Expense"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Void Confirmation Modal */}
      {voidingSale && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#121215] border border-rose-500/30 rounded-2xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-semibold text-rose-400">Void Invoice: {voidingSale.saleNumber}</h3>
            <p className="text-sm text-zinc-400">
              This will restore items to stock and cancel the invoice.
            </p>
            <form onSubmit={handleVoidSale} className="space-y-4">
              <input
                type="text"
                required
                autoFocus
                placeholder="Reason for voiding..."
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-sm text-white focus:outline-none"
              />
              <div className="flex justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setVoidingSale(null)}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-sm font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={voidLoading}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white font-semibold rounded-xl text-sm transition-colors"
                >
                  {voidLoading ? "Voiding..." : "Confirm Void"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
