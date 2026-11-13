"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import { formatCurrency, formatDate } from "@/lib/formatters";
import {
  BarChart3,
  Calendar,
  Download,
  Printer,
  TrendingUp,
  DollarSign,
  Package,
  AlertTriangle,
  RefreshCw,
  Receipt,
  Layers,
  ArrowRight,
} from "lucide-react";

export default function ReportsPage() {
  const { user, permissions, settings, loading: authLoading } = useAuth();
  const router = useRouter();

  const [period, setPeriod] = useState<
    "today" | "yesterday" | "this_week" | "this_month" | "last_30_days" | "custom"
  >("today");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [reportData, setReportData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ period });
      if (period === "custom") {
        if (customStart) params.set("startDate", customStart);
        if (customEnd) params.set("endDate", customEnd);
      }

      const res = await fetch(`/api/reports/summary?${params.toString()}`);
      const data = await res.json();
      if (data.summary) {
        setReportData(data);
      }
    } catch (err) {
      console.error("Report fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [period, customStart, customEnd]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    } else if (user) {
      fetchReport();
    }
  }, [user, authLoading, router, fetchReport]);

  const currency = settings?.currency || "Rs.";
  const summary = reportData?.summary;
  const paymentMethods = reportData?.paymentMethods || {};
  const expenseCategories = reportData?.expenseCategories || {};
  const topProducts = reportData?.topProducts || [];
  const inventoryStatus = reportData?.inventoryStatus;

  return (
    <div className="min-h-screen bg-[#07080a] text-slate-100 flex flex-col">
      <Navbar />

      <main className="max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6 flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#1c2230]">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <BarChart3 className="w-6 h-6 text-emerald-400" />
              <span>Profit & Loss Financial Reports</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Historical purchase cost snapshots ensure past profit reports remain 100% accurate.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchReport}
              title="Refresh Report Data"
              className="p-2 bg-[#121622] hover:bg-[#1a2130] border border-[#242c3d] rounded-lg text-slate-300 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 px-3 py-2 bg-[#141926] hover:bg-[#1c2232] border border-[#242c3d] text-slate-200 rounded-lg text-xs font-semibold transition-colors"
            >
              <Printer className="w-3.5 h-3.5 text-slate-400" />
              <span>Print Statement</span>
            </button>

            <a
              href="/api/reports/export?type=sales"
              download
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 rounded-lg text-xs font-semibold transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>Export Sales CSV</span>
            </a>
          </div>
        </div>

        {/* Date Period Filter Tabs */}
        <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto text-xs pb-1 md:pb-0">
            {[
              { id: "today", label: "Today (End of Day)" },
              { id: "yesterday", label: "Yesterday" },
              { id: "this_week", label: "This Week" },
              { id: "this_month", label: "This Month" },
              { id: "last_30_days", label: "Last 30 Days" },
              { id: "custom", label: "Custom Range" },
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => setPeriod(p.id as any)}
                className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
                  period === p.id
                    ? "bg-emerald-600 text-white font-bold"
                    : "bg-[#141926] text-slate-300 hover:bg-[#1a2130] border border-[#242c3d]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {period === "custom" && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="px-2 py-1.5 bg-[#080a0f] border border-[#242c3d] rounded-lg text-xs text-white"
              />
              <span>to</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="px-2 py-1.5 bg-[#080a0f] border border-[#242c3d] rounded-lg text-xs text-white"
              />
              <button
                onClick={fetchReport}
                className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold"
              >
                Apply
              </button>
            </div>
          )}
        </div>

        {/* Incomplete Cost Warning Banner (if applicable) */}
        {summary?.hasEstimatedCosts && (
          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-300">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Notice regarding Estimated Cost Data:</span>{" "}
              {summary.estimatedCostLineItemsCount} sale item(s) in this period had zero or unrecorded purchase costs when sold. Gross profit for those items has been computed using estimated cost data.
            </div>
          </div>
        )}

        {/* Top High-Level Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-[#0f131c] border border-[#1c2230]">
            <div className="text-xs text-slate-400">Sales Revenue (Net)</div>
            <div className="text-2xl font-bold text-white mt-1">
              {formatCurrency(summary?.salesRevenue, currency)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              {summary?.completedSalesCount || 0} completed invoices
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0f131c] border border-[#1c2230]">
            <div className="text-xs text-slate-400">Cost of Goods Sold (COGS)</div>
            <div className="text-2xl font-bold text-slate-300 mt-1">
              {formatCurrency(summary?.cogs, currency)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              Recorded inventory purchase cost
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0f131c] border border-[#1c2230]">
            <div className="text-xs text-slate-400">Gross Profit</div>
            <div className="text-2xl font-bold text-emerald-400 mt-1">
              {formatCurrency(summary?.grossProfit, currency)}
            </div>
            <div className="text-[11px] text-emerald-400/80 font-medium mt-1">
              Gross Margin: {summary?.grossMarginPercent?.toFixed(1) || 0}%
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#0f131c] border border-[#1c2230]">
            <div className="text-xs text-slate-400">Net Business Profit</div>
            <div
              className={`text-2xl font-bold mt-1 ${
                summary?.netProfit >= 0 ? "text-emerald-400" : "text-rose-400"
              }`}
            >
              {formatCurrency(summary?.netProfit, currency)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">
              After {formatCurrency(summary?.operatingExpenses, currency)} expenses
            </div>
          </div>
        </div>

        {/* The Formal Profit & Loss Statement Table */}
        <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl overflow-hidden shadow-xl">
          <div className="p-4 border-b border-[#1c2230] bg-[#121622] flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-emerald-400" />
              <span>Statement of Profit and Loss</span>
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              Period: {formatDate(reportData?.startDate, false)} to {formatDate(reportData?.endDate, false)}
            </span>
          </div>

          <div className="p-5 font-mono text-xs space-y-3">
            {/* Revenue Section */}
            <div className="space-y-1.5">
              <div className="text-slate-400 uppercase tracking-wider text-[11px] font-bold border-b border-[#1c2230] pb-1">
                1. REVENUE
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Gross Sales Subtotal</span>
                <span>{formatCurrency(summary?.grossSalesSubtotal, currency)}</span>
              </div>
              <div className="flex justify-between text-rose-400">
                <span>Less: Customer Discounts Given</span>
                <span>-{formatCurrency(summary?.discountsGiven, currency)}</span>
              </div>
              <div className="flex justify-between text-white font-bold pt-1 border-t border-[#1c2230]">
                <span>TOTAL SALES REVENUE</span>
                <span className="text-emerald-400">
                  {formatCurrency(summary?.salesRevenue, currency)}
                </span>
              </div>
            </div>

            {/* Cost of Goods Sold */}
            <div className="space-y-1.5 pt-2">
              <div className="text-slate-400 uppercase tracking-wider text-[11px] font-bold border-b border-[#1c2230] pb-1">
                2. COST OF SALES
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Cost of Goods Sold (COGS at wholesale purchase price)</span>
                <span>-{formatCurrency(summary?.cogs, currency)}</span>
              </div>
              <div className="flex justify-between text-white font-bold pt-1 border-t border-[#1c2230]">
                <span>GROSS PROFIT</span>
                <span className="text-emerald-400">
                  {formatCurrency(summary?.grossProfit, currency)} ({summary?.grossMarginPercent?.toFixed(1) || 0}%)
                </span>
              </div>
            </div>

            {/* Operating Expenses */}
            <div className="space-y-1.5 pt-2">
              <div className="text-slate-400 uppercase tracking-wider text-[11px] font-bold border-b border-[#1c2230] pb-1">
                3. OPERATING EXPENSES
              </div>
              {Object.keys(expenseCategories).length === 0 ? (
                <div className="text-slate-500 italic">No operating expenses recorded for this period.</div>
              ) : (
                Object.entries(expenseCategories).map(([cat, amt]) => (
                  <div key={cat} className="flex justify-between text-slate-300">
                    <span className="capitalize">{cat.replace(/_/g, " ").toLowerCase()}</span>
                    <span>-{formatCurrency(amt as number, currency)}</span>
                  </div>
                ))
              )}
              <div className="flex justify-between text-slate-300 font-semibold pt-1 border-t border-[#1c2230]">
                <span>TOTAL OPERATING EXPENSES</span>
                <span className="text-rose-400">
                  -{formatCurrency(summary?.operatingExpenses, currency)}
                </span>
              </div>
            </div>

            {/* Final Net Profit */}
            <div className="pt-3 border-t-2 border-[#242c3d]">
              <div className="flex justify-between text-sm sm:text-base font-bold text-white bg-[#141926] p-3 rounded-lg border border-[#242c3d]">
                <span>NET PROFIT / (LOSS)</span>
                <span
                  className={
                    summary?.netProfit >= 0 ? "text-emerald-400" : "text-rose-400"
                  }
                >
                  {formatCurrency(summary?.netProfit, currency)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Two Column Section: Cash Collections & Inventory Valuation */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Cash Flow Reconciliation */}
          <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-emerald-400" />
              <span>Cash Flow & Register Reconciliation</span>
            </h3>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Cash Sales Tendered:</span>
                <span className="font-mono font-semibold text-white">
                  {formatCurrency(paymentMethods["CASH"] || 0, currency)}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Card Payments:</span>
                <span className="font-mono">{formatCurrency(paymentMethods["CARD"] || 0, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Bank Transfers:</span>
                <span className="font-mono">{formatCurrency(paymentMethods["BANK_TRANSFER"] || 0, currency)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Other Payments:</span>
                <span className="font-mono">{formatCurrency(paymentMethods["OTHER"] || 0, currency)}</span>
              </div>

              <div className="pt-2 border-t border-[#1c2230] flex justify-between text-slate-300">
                <span>Less: Cash Operating Expenses & Draws:</span>
                <span className="font-mono text-rose-400">
                  -{formatCurrency(summary?.operatingExpenses + summary?.otherCashOutflows, currency)}
                </span>
              </div>

              <div className="pt-2 border-t border-[#1c2230] flex justify-between text-sm font-bold text-white">
                <span>Net Cash Movement:</span>
                <span
                  className={`font-mono ${
                    summary?.netCashMovement >= 0 ? "text-emerald-400" : "text-rose-400"
                  }`}
                >
                  {formatCurrency(summary?.netCashMovement, currency)}
                </span>
              </div>
            </div>
          </div>

          {/* Current Stock Valuation Summary */}
          <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Package className="w-4 h-4 text-cyan-400" />
                <span>Current Inventory Asset Valuation</span>
              </h3>
              <a
                href="/api/reports/export?type=inventory"
                download
                className="text-[11px] text-cyan-400 hover:underline flex items-center gap-1"
              >
                <span>Export Valuation</span>
                <ArrowRight className="w-3 h-3" />
              </a>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Total Active Products:</span>
                <span className="font-bold text-white font-mono">
                  {inventoryStatus?.totalProductsCount || 0}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Total Physical Units on Hand:</span>
                <span className="font-bold text-white font-mono">
                  {inventoryStatus?.totalStockUnits || 0} units
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Total Inventory Value at Cost:</span>
                <span className="font-mono font-bold text-cyan-300">
                  {formatCurrency(inventoryStatus?.valuationAtCost, currency)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Total Inventory Value at Retail:</span>
                <span className="font-mono font-bold text-white">
                  {formatCurrency(inventoryStatus?.valuationAtRetail, currency)}
                </span>
              </div>
              <div className="flex justify-between text-emerald-400 font-semibold pt-1 border-t border-[#1c2230]">
                <span>Potential Unrealized Retail Margin:</span>
                <span className="font-mono">
                  {formatCurrency(inventoryStatus?.potentialProfit, currency)}
                </span>
              </div>
              <div className="flex justify-between text-slate-400 pt-1 text-[11px]">
                <span>Low / Out of Stock Items:</span>
                <span className="font-bold text-amber-400 font-mono">
                  {inventoryStatus?.lowStockCount || 0} low, {inventoryStatus?.outOfStockCount || 0} out
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Top Selling Products in Period */}
        <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl overflow-hidden shadow-xl">
          <div className="p-4 border-b border-[#1c2230] bg-[#121622]">
            <h3 className="text-sm font-bold text-white">Top Performing Products (This Period)</h3>
          </div>
          <div className="p-4">
            {topProducts.length === 0 ? (
              <div className="py-6 text-center text-slate-500 text-xs">
                No product sales recorded in this period.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {topProducts.map((p: any, idx: number) => (
                  <div
                    key={idx}
                    className="p-3 bg-[#141926] border border-[#242c3d] rounded-lg flex items-center justify-between"
                  >
                    <div>
                      <div className="text-xs font-semibold text-white">{p.name}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5 font-mono">
                        {p.quantity} units sold
                      </div>
                    </div>
                    <div className="text-sm font-bold text-emerald-400 font-mono">
                      {formatCurrency(p.revenue, currency)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

