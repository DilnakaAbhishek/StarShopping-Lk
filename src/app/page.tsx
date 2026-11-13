"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import { formatCurrency, formatDate } from "@/lib/formatters";
import {
  TrendingUp,
  DollarSign,
  Package,
  AlertTriangle,
  ShoppingCart,
  PlusCircle,
  Receipt,
  ArrowUpRight,
  RefreshCw,
  Eye,
  CheckCircle2,
  Clock,
} from "lucide-react";
import ReceiptModal from "@/components/ReceiptModal";
import StockAdjustmentModal from "@/components/StockAdjustmentModal";

export default function DashboardPage() {
  const { user, permissions, settings, loading: authLoading } = useAuth();
  const router = useRouter();

  const [summaryData, setSummaryData] = useState<any>(null);
  const [recentSales, setRecentSales] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSaleForReceipt, setSelectedSaleForReceipt] = useState<any | null>(null);
  const [productToRestock, setProductToRestock] = useState<any | null>(null);

  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      const isPrivileged = permissions?.canViewFinancials;

      const promises: Promise<any>[] = [
        fetch("/api/sales?limit=8").then((r) => r.json()),
      ];

      if (isPrivileged) {
        promises.push(fetch("/api/reports/summary?period=today").then((r) => r.json()));
      } else {
        promises.push(fetch("/api/inventory?filter=low_stock").then((r) => r.json()));
      }

      const [salesRes, summaryRes] = await Promise.all(promises);

      if (salesRes.sales) {
        setRecentSales(salesRes.sales);
      }

      if (summaryRes) {
        setSummaryData(summaryRes);
      }
    } catch (err) {
      console.error("Dashboard error:", err);
    } finally {
      setLoading(false);
    }
  }, [permissions?.canViewFinancials]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    } else if (user) {
      fetchDashboardData();
    }
  }, [user, authLoading, router, fetchDashboardData]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-[#07080a] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-500" />
      </div>
    );
  }

  const currency = settings?.currency || "Rs.";
  const isPrivileged = permissions?.canViewFinancials;
  const isOwner = permissions?.canManageSettings;

  const lowStockList = isPrivileged
    ? summaryData?.inventoryStatus?.lowStockItems || []
    : summaryData?.products || [];

  const outOfStockList = isPrivileged
    ? summaryData?.inventoryStatus?.outOfStockItems || []
    : [];

  return (
    <div className="min-h-screen bg-[#07080a] text-slate-100">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Welcome & Quick Action Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#1c2230]">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <span>Today&apos;s Store Dashboard</span>
              <span className="text-xs px-2 py-0.5 rounded bg-[#161b26] text-slate-400 font-mono border border-[#242c3d]">
                {new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" })}
              </span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Logged in as <span className="text-white font-medium">{user.name}</span> ({user.role}). Internal system records.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchDashboardData}
              title="Refresh Figures"
              className="p-2 bg-[#121622] hover:bg-[#1a2130] border border-[#242c3d] rounded-lg text-slate-300 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <Link
              href="/pos"
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-semibold shadow-lg shadow-emerald-950/40 transition-all"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Record Sale (POS)</span>
            </Link>

            {permissions?.canManageInventory && (
              <Link
                href="/inventory"
                className="hidden sm:flex items-center gap-1.5 px-3 py-2 bg-[#141924] hover:bg-[#1b2232] border border-[#242c3d] text-slate-200 rounded-lg text-xs font-medium transition-colors"
              >
                <PlusCircle className="w-3.5 h-3.5 text-emerald-400" />
                <span>Add Product</span>
              </Link>
            )}
          </div>
        </div>

        {/* Alerts Section (Low Stock / Out of Stock) */}
        {(outOfStockList.length > 0 || lowStockList.length > 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {outOfStockList.length > 0 && (
              <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-rose-300">
                      {outOfStockList.length} Item(s) Out of Stock!
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {outOfStockList.map((p: any) => p.name).slice(0, 2).join(", ")}
                      {outOfStockList.length > 2 && ` +${outOfStockList.length - 2} more`}
                    </div>
                  </div>
                </div>
                <Link
                  href="/inventory?filter=out_of_stock"
                  className="px-2.5 py-1 text-[11px] font-medium bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 rounded border border-rose-500/40 transition-colors"
                >
                  Restock List &rarr;
                </Link>
              </div>
            )}

            {lowStockList.length > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-semibold text-amber-300">
                      {lowStockList.length} Item(s) Running Low
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {lowStockList.map((p: any) => p.name).slice(0, 2).join(", ")}
                      {lowStockList.length > 2 && ` +${lowStockList.length - 2} more`}
                    </div>
                  </div>
                </div>
                <Link
                  href="/inventory?filter=low_stock"
                  className="px-2.5 py-1 text-[11px] font-medium bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 rounded border border-amber-500/40 transition-colors"
                >
                  View Low Items &rarr;
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Primary Metric Cards */}
        {isPrivileged ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Sales Revenue */}
            <div className="p-4 rounded-xl bg-[#0f131c] border border-[#1c2230] hover:border-slate-700 transition-colors">
              <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                <span>Today&apos;s Sales Revenue</span>
                <DollarSign className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                {formatCurrency(summaryData?.summary?.salesRevenue, currency)}
              </div>
              <div className="flex items-center gap-2 mt-2 text-[11px] text-slate-400">
                <span className="text-emerald-400 font-medium">
                  {summaryData?.summary?.completedSalesCount || 0} sales
                </span>
                {summaryData?.summary?.discountsGiven > 0 && (
                  <span>(Disc: -{formatCurrency(summaryData?.summary?.discountsGiven, currency)})</span>
                )}
              </div>
            </div>

            {/* Gross Profit */}
            <div className="p-4 rounded-xl bg-[#0f131c] border border-[#1c2230] hover:border-slate-700 transition-colors">
              <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                <span>Gross Profit (After COGS)</span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-xl sm:text-2xl font-bold text-emerald-400 tracking-tight">
                {formatCurrency(summaryData?.summary?.grossProfit, currency)}
              </div>
              <div className="flex items-center justify-between mt-2 text-[11px] text-slate-400">
                <span>Margin: {summaryData?.summary?.grossMarginPercent?.toFixed(1) || 0}%</span>
                <span>COGS: {formatCurrency(summaryData?.summary?.cogs, currency)}</span>
              </div>
            </div>

            {/* Operating Expenses & Net Cash */}
            <div className="p-4 rounded-xl bg-[#0f131c] border border-[#1c2230] hover:border-slate-700 transition-colors">
              <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                <span>Today&apos;s Expenses</span>
                <Receipt className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-xl sm:text-2xl font-bold text-slate-200 tracking-tight">
                {formatCurrency(summaryData?.summary?.operatingExpenses, currency)}
              </div>
              <div className="flex items-center justify-between mt-2 text-[11px]">
                <span className="text-slate-400">Net Profit:</span>
                <span className={`font-semibold ${summaryData?.summary?.netProfit >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {formatCurrency(summaryData?.summary?.netProfit, currency)}
                </span>
              </div>
            </div>

            {/* Current Stock Valuation */}
            <div className="p-4 rounded-xl bg-[#0f131c] border border-[#1c2230] hover:border-slate-700 transition-colors">
              <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
                <span>Stock Valuation (Cost)</span>
                <Package className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-xl sm:text-2xl font-bold text-cyan-300 tracking-tight">
                {formatCurrency(summaryData?.inventoryStatus?.valuationAtCost, currency)}
              </div>
              <div className="flex items-center justify-between mt-2 text-[11px] text-slate-400">
                <span>{summaryData?.inventoryStatus?.totalProductsCount || 0} products</span>
                <span>Retail: {formatCurrency(summaryData?.inventoryStatus?.valuationAtRetail, currency)}</span>
              </div>
            </div>
          </div>
        ) : (
          /* Staff Cashier Focused Card */
          <div className="p-6 rounded-xl bg-[#0f131c] border border-[#1c2230] flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="space-y-1">
              <div className="text-xs uppercase tracking-wider text-emerald-400 font-semibold font-mono">
                Cashier Point of Sale Ready
              </div>
              <h2 className="text-xl font-bold text-white">Fast Register & Sales Recording</h2>
              <p className="text-xs text-slate-400 max-w-lg">
                Quickly search items by name, barcode, or category, customize quantities and discount, and record multi-product sales with automatic stock deduction.
              </p>
            </div>
            <Link
              href="/pos"
              className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-sm font-bold shadow-lg shadow-emerald-950/40 flex items-center gap-2 shrink-0 transition-transform active:scale-95"
            >
              <ShoppingCart className="w-5 h-5" />
              <span>Launch POS Register &rarr;</span>
            </Link>
          </div>
        )}

        {/* Two-column layout: Recent Sales & Low Stock List */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Sales List (Takes 2 cols) */}
          <div className="lg:col-span-2 bg-[#0f131c] border border-[#1c2230] rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#1c2230] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-white">Recent Sales Transactions</h3>
              </div>
              <Link
                href="/sales"
                className="text-xs text-slate-400 hover:text-emerald-400 flex items-center gap-1 transition-colors"
              >
                <span>View All History</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#141924] text-slate-400 border-b border-[#1c2230]">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Invoice #</th>
                    <th className="py-2.5 px-3 font-medium">Time</th>
                    <th className="py-2.5 px-3 font-medium">Items</th>
                    <th className="py-2.5 px-3 font-medium">Payment</th>
                    <th className="py-2.5 px-3 font-medium text-right">Amount</th>
                    {isPrivileged && <th className="py-2.5 px-3 font-medium text-right">Gross Profit</th>}
                    <th className="py-2.5 px-3 font-medium text-center">Status</th>
                    <th className="py-2.5 px-3 font-medium text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1c2230] text-slate-200">
                  {recentSales.length === 0 ? (
                    <tr>
                      <td colSpan={isPrivileged ? 8 : 7} className="py-8 text-center text-slate-500">
                        No transactions recorded yet today.
                      </td>
                    </tr>
                  ) : (
                    recentSales.map((sale) => (
                      <tr key={sale.id} className="hover:bg-[#141926]/50 transition-colors">
                        <td className="py-2.5 px-3 font-mono font-medium text-emerald-300">
                          {sale.saleNumber}
                        </td>
                        <td className="py-2.5 px-3 text-slate-400 whitespace-nowrap">
                          {formatDate(sale.createdAt, true)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-300">
                          {sale.items?.length || 1} line item(s)
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#1a2130] text-slate-300 border border-[#242c3d]">
                            {sale.paymentMethod}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-right text-white">
                          {formatCurrency(sale.totalAmount, currency)}
                        </td>
                        {isPrivileged && (
                          <td className="py-2.5 px-3 font-semibold text-right text-emerald-400">
                            {formatCurrency(sale.grossProfit, currency)}
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-center">
                          {sale.status === "COMPLETED" ? (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                              PAID
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-rose-500/10 text-rose-300 border border-rose-500/30">
                              VOIDED
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <button
                            onClick={() => setSelectedSaleForReceipt(sale)}
                            title="Print / View Receipt"
                            className="p-1 text-slate-400 hover:text-emerald-400 hover:bg-[#1a2232] rounded transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Low Stock & Restock Action List (1 col) */}
          <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl overflow-hidden flex flex-col">
            <div className="p-4 border-b border-[#1c2230] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-semibold text-white">Restock Watchlist</h3>
              </div>
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/30 font-medium">
                {lowStockList.length + outOfStockList.length} items
              </span>
            </div>

            <div className="p-3 divide-y divide-[#1c2230] flex-1 overflow-y-auto max-h-[420px]">
              {lowStockList.length === 0 && outOfStockList.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-xs">
                  <CheckCircle2 className="w-6 h-6 mx-auto text-emerald-500/40 mb-2" />
                  All inventory items are currently above their low-stock thresholds.
                </div>
              ) : (
                [...outOfStockList, ...lowStockList].map((p: any) => (
                  <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-200 truncate">
                        {p.name}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                        <span className="font-mono text-[10px] text-slate-500">{p.sku || "NO-SKU"}</span>
                        <span>&bull;</span>
                        <span>Threshold: {p.lowStockThreshold}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          p.quantityOnHand <= 0
                            ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                            : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                        }`}
                      >
                        {p.quantityOnHand <= 0 ? "OUT" : `${p.quantityOnHand} Left`}
                      </span>

                      {permissions?.canManageInventory && (
                        <button
                          onClick={() => setProductToRestock(p)}
                          className="px-2 py-1 bg-[#1a2130] hover:bg-emerald-600 hover:text-white text-slate-300 rounded text-[11px] font-medium border border-[#242c3d] transition-colors"
                        >
                          + Restock
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 bg-[#121622] border-t border-[#1c2230] text-center">
              <Link
                href="/inventory"
                className="text-xs text-slate-300 hover:text-white font-medium"
              >
                Go to Full Inventory Management &rarr;
              </Link>
            </div>
          </div>
        </div>

        {/* End of day figures quick reminder for owner */}
        {isOwner && (
          <div className="p-4 rounded-xl bg-gradient-to-r from-[#111624] to-[#0c0e14] border border-[#242c3d] flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">Daily Closing & End-of-Day Figures</div>
                <div className="text-xs text-slate-400">
                  Ready to balance the till? Export today&apos;s transactions to CSV or review cash collections.
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/reports"
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#1a2130] hover:bg-[#222c40] text-slate-200 border border-[#2c364d] transition-colors"
              >
                Review Daily Reports
              </Link>
              <a
                href="/api/reports/export?type=sales"
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 transition-colors"
              >
                Export CSV
              </a>
            </div>
          </div>
        )}
      </main>

      {/* Printable Receipt Modal */}
      {selectedSaleForReceipt && (
        <ReceiptModal
          sale={selectedSaleForReceipt}
          currency={currency}
          businessName={settings?.businessName || "Tharuwa Retail Store"}
          receiptFooter={settings?.receiptFooter}
          onClose={() => setSelectedSaleForReceipt(null)}
        />
      )}

      {/* Quick Restock Modal */}
      {productToRestock && (
        <StockAdjustmentModal
          product={productToRestock}
          currency={currency}
          canViewCostPrice={Boolean(permissions?.canViewCostPrice)}
          onClose={() => setProductToRestock(null)}
          onSuccess={() => {
            setProductToRestock(null);
            fetchDashboardData();
          }}
        />
      )}
    </div>
  );
}

