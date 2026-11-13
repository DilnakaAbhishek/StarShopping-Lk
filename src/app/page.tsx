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
  Eye,
  ArrowRight,
  RefreshCw,
  Plus,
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
        fetch("/api/sales?limit=6").then((r) => r.json()),
      ];

      if (isPrivileged) {
        promises.push(fetch("/api/reports/summary?period=today").then((r) => r.json()));
      } else {
        promises.push(fetch("/api/inventory?filter=low_stock").then((r) => r.json()));
      }

      const [salesRes, summaryRes] = await Promise.all(promises);

      if (salesRes.sales) setRecentSales(salesRes.sales);
      if (summaryRes) setSummaryData(summaryRes);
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
      <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-500" />
      </div>
    );
  }

  const currency = settings?.currency || "Rs.";
  const isPrivileged = permissions?.canViewFinancials;

  const lowStockList = isPrivileged
    ? summaryData?.inventoryStatus?.lowStockItems || []
    : summaryData?.products || [];

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      <Navbar />

      <main className="max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6 flex-1">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Hello, {user.name}
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Today&apos;s store performance and inventory status.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchDashboardData}
              title="Refresh"
              className="p-2.5 rounded-xl bg-[#141417] hover:bg-zinc-800 border border-[#27272a] text-zinc-400 hover:text-white transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <Link
              href="/pos"
              className="flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold rounded-xl shadow-sm transition-all"
            >
              <ShoppingCart className="w-4 h-4 stroke-[2.5]" />
              <span>Record Sale</span>
            </Link>
          </div>
        </div>

        {/* 3 Main Metric Cards with Distinct Purpose Colors */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* 1. Today's Sales -> Blue / Sky theme */}
          <div className="p-6 rounded-2xl bg-gradient-to-b from-sky-500/10 via-[#121215] to-[#121215] border border-sky-500/25 shadow-lg">
            <div className="flex items-center justify-between text-sky-400 text-sm font-semibold">
              <span className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400 animate-pulse" />
                Today&apos;s Sales Revenue
              </span>
              <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-400">
                <DollarSign className="w-5 h-5" />
              </div>
            </div>
            <div className="text-3xl font-extrabold text-white mt-3 tracking-tight">
              {formatCurrency(summaryData?.summary?.salesRevenue || 0, currency)}
            </div>
            <div className="text-sm text-sky-300/80 mt-2 flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-300 font-medium text-xs">
                {summaryData?.summary?.completedSalesCount || recentSales.length} sales
              </span>
              <span>recorded today</span>
            </div>
          </div>

          {/* 2. Today's Profit -> Emerald / Green theme */}
          {isPrivileged ? (
            <div className="p-6 rounded-2xl bg-gradient-to-b from-emerald-500/10 via-[#121215] to-[#121215] border border-emerald-500/25 shadow-lg">
              <div className="flex items-center justify-between text-emerald-400 text-sm font-semibold">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                  Today&apos;s Gross Profit
                </span>
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>
              <div className="text-3xl font-extrabold text-emerald-400 mt-3 tracking-tight">
                {formatCurrency(summaryData?.summary?.grossProfit || 0, currency)}
              </div>
              <div className="text-sm text-emerald-300/80 mt-2 flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 font-medium text-xs">
                  {summaryData?.summary?.grossMarginPercent?.toFixed(1) || 0}% margin
                </span>
                <span>take-home profit</span>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-2xl bg-gradient-to-b from-emerald-500/10 via-[#121215] to-[#121215] border border-emerald-500/25 shadow-lg">
              <div className="flex items-center justify-between text-emerald-400 text-sm font-semibold">
                <span>Register Ready</span>
                <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                  <ShoppingCart className="w-5 h-5" />
                </div>
              </div>
              <div className="text-2xl font-bold text-white mt-3">
                Point of Sale Open
              </div>
              <div className="text-sm text-zinc-400 mt-2">
                Fast product checkout
              </div>
            </div>
          )}

          {/* 3. Stock Health -> Amber (low) or Emerald (good) */}
          <div
            className={`p-6 rounded-2xl bg-gradient-to-b ${
              lowStockList.length > 0
                ? "from-amber-500/10 via-[#121215] to-[#121215] border border-amber-500/25"
                : "from-zinc-800/40 via-[#121215] to-[#121215] border border-[#27272a]"
            } shadow-lg`}
          >
            <div className="flex items-center justify-between text-sm font-semibold">
              <span
                className={
                  lowStockList.length > 0
                    ? "text-amber-400 flex items-center gap-2"
                    : "text-zinc-300 flex items-center gap-2"
                }
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    lowStockList.length > 0
                      ? "bg-amber-400 animate-pulse"
                      : "bg-emerald-400"
                  }`}
                />
                Stock Health
              </span>
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  lowStockList.length > 0
                    ? "bg-amber-500/15 border border-amber-500/30 text-amber-400"
                    : "bg-zinc-800 border border-zinc-700 text-zinc-300"
                }`}
              >
                <Package className="w-5 h-5" />
              </div>
            </div>
            <div className="text-3xl font-extrabold mt-3 tracking-tight">
              {lowStockList.length > 0 ? (
                <span className="text-amber-400">{lowStockList.length} Items Low</span>
              ) : (
                <span className="text-emerald-400">All Good</span>
              )}
            </div>
            <div className="text-sm text-zinc-400 mt-2">
              {lowStockList.length > 0
                ? "Restock recommended"
                : "No items running below threshold"}
            </div>
          </div>
        </div>

        {/* Two Column Layout: Recent Sales & Restock List */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Sales (2 cols) */}
          <div className="lg:col-span-2 bg-[#121215] border border-[#27272a] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Recent Transactions</h3>
              <Link
                href="/reports"
                className="text-sm text-zinc-400 hover:text-emerald-400 flex items-center gap-1.5 transition-colors font-medium"
              >
                <span>View all</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="divide-y divide-zinc-800/80">
              {recentSales.length === 0 ? (
                <div className="py-12 text-center text-zinc-500 text-sm">
                  No sales recorded yet today.
                </div>
              ) : (
                recentSales.map((sale) => (
                  <div
                    key={sale.id}
                    className="py-3.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-zinc-100">
                          {sale.saleNumber}
                        </span>
                        {sale.status === "VOIDED" ? (
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-500/15 text-rose-400">
                            Voided
                          </span>
                        ) : isPrivileged && sale.grossProfit !== undefined ? (
                          <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-400">
                            +{formatCurrency(sale.grossProfit, currency)} profit
                          </span>
                        ) : null}
                      </div>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        {formatDate(sale.createdAt, true)} &bull; {sale.items?.length || 1} item(s)
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="font-bold text-white text-base">
                          {formatCurrency(sale.totalAmount, currency)}
                        </div>
                        <div className="text-xs text-zinc-400 font-medium">
                          {sale.paymentMethod === "CASH" ? (
                            <span className="text-emerald-400/80">Cash</span>
                          ) : (
                            <span className="text-sky-400/80">{sale.paymentMethod}</span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => setSelectedSaleForReceipt(sale)}
                        title="View receipt"
                        className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Restock Alerts (1 col) */}
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Restock Watch</h3>
              <Link
                href="/inventory"
                className="text-sm text-zinc-400 hover:text-white font-medium"
              >
                All Stock
              </Link>
            </div>

            <div className="divide-y divide-zinc-800/80">
              {lowStockList.length === 0 ? (
                <div className="py-12 text-center text-zinc-500 text-sm">
                  All items are well-stocked!
                </div>
              ) : (
                lowStockList.slice(0, 5).map((p: any) => (
                  <div key={p.id} className="py-3.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-zinc-100 truncate">
                        {p.name}
                      </div>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        {p.quantityOnHand} units remaining
                      </div>
                    </div>

                    {permissions?.canManageInventory && (
                      <button
                        onClick={() => setProductToRestock(p)}
                        className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-sm font-medium transition-colors"
                      >
                        + Restock
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Modals */}
      {selectedSaleForReceipt && (
        <ReceiptModal
          sale={selectedSaleForReceipt}
          currency={currency}
          businessName={settings?.businessName || "startshopping"}
          receiptFooter={settings?.receiptFooter}
          onClose={() => setSelectedSaleForReceipt(null)}
        />
      )}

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
