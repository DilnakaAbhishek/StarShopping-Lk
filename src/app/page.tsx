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
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Hello, {user.name}
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Today&apos;s store performance and inventory status.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={fetchDashboardData}
              title="Refresh"
              className="p-2 rounded-lg bg-[#141417] hover:bg-zinc-800 border border-[#27272a] text-zinc-400 hover:text-white transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            <Link
              href="/pos"
              className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-semibold rounded-xl shadow-sm transition-all"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Record Sale</span>
            </Link>
          </div>
        </div>

        {/* 3 Main Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* 1. Today's Sales */}
          <div className="p-5 rounded-2xl bg-[#121215] border border-[#27272a]">
            <div className="flex items-center justify-between text-zinc-400 text-xs">
              <span>Today&apos;s Sales</span>
              <DollarSign className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-bold text-white mt-2">
              {formatCurrency(summaryData?.summary?.salesRevenue || 0, currency)}
            </div>
            <div className="text-xs text-zinc-500 mt-1">
              {summaryData?.summary?.completedSalesCount || recentSales.length} transactions recorded
            </div>
          </div>

          {/* 2. Today's Profit (if authorized) or Quick POS info */}
          {isPrivileged ? (
            <div className="p-5 rounded-2xl bg-[#121215] border border-[#27272a]">
              <div className="flex items-center justify-between text-zinc-400 text-xs">
                <span>Today&apos;s Gross Profit</span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-bold text-emerald-400 mt-2">
                {formatCurrency(summaryData?.summary?.grossProfit || 0, currency)}
              </div>
              <div className="text-xs text-zinc-500 mt-1">
                Margin: {summaryData?.summary?.grossMarginPercent?.toFixed(1) || 0}%
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-[#121215] border border-[#27272a]">
              <div className="flex items-center justify-between text-zinc-400 text-xs">
                <span>Register Ready</span>
                <ShoppingCart className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-base font-semibold text-white mt-2">
                Point of Sale Open
              </div>
              <div className="text-xs text-zinc-500 mt-1">
                Fast barcode & product checkout
              </div>
            </div>
          )}

          {/* 3. Stock Health */}
          <div className="p-5 rounded-2xl bg-[#121215] border border-[#27272a]">
            <div className="flex items-center justify-between text-zinc-400 text-xs">
              <span>Stock Status</span>
              <Package className="w-4 h-4 text-zinc-400" />
            </div>
            <div className="text-2xl font-bold text-white mt-2">
              {lowStockList.length > 0 ? (
                <span className="text-amber-400">{lowStockList.length} Low</span>
              ) : (
                <span className="text-emerald-400">All Good</span>
              )}
            </div>
            <div className="text-xs text-zinc-500 mt-1">
              {lowStockList.length > 0
                ? "Items running below threshold"
                : "No items currently out of stock"}
            </div>
          </div>
        </div>

        {/* Two Column Layout: Recent Sales & Restock List */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Sales (2 cols) */}
          <div className="lg:col-span-2 bg-[#121215] border border-[#27272a] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Recent Transactions</h3>
              <Link
                href="/reports"
                className="text-xs text-zinc-400 hover:text-emerald-400 flex items-center gap-1 transition-colors"
              >
                <span>View all</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="divide-y divide-zinc-800/80">
              {recentSales.length === 0 ? (
                <div className="py-12 text-center text-zinc-500 text-xs">
                  No sales recorded yet today.
                </div>
              ) : (
                recentSales.map((sale) => (
                  <div
                    key={sale.id}
                    className="py-3 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-zinc-200">
                        {sale.saleNumber}
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        {formatDate(sale.createdAt, true)} &bull; {sale.items?.length || 1} item(s)
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="font-semibold text-white">
                          {formatCurrency(sale.totalAmount, currency)}
                        </div>
                        <div className="text-[10px] text-zinc-500">{sale.paymentMethod}</div>
                      </div>

                      <button
                        onClick={() => setSelectedSaleForReceipt(sale)}
                        title="View receipt"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Restock Alerts (1 col) */}
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">Restock Watch</h3>
              <Link
                href="/inventory"
                className="text-xs text-zinc-400 hover:text-white"
              >
                All Stock
              </Link>
            </div>

            <div className="divide-y divide-zinc-800/80">
              {lowStockList.length === 0 ? (
                <div className="py-12 text-center text-zinc-500 text-xs">
                  All items are well-stocked!
                </div>
              ) : (
                lowStockList.slice(0, 5).map((p: any) => (
                  <div key={p.id} className="py-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-zinc-200 truncate">
                        {p.name}
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        {p.quantityOnHand} units remaining
                      </div>
                    </div>

                    {permissions?.canManageInventory && (
                      <button
                        onClick={() => setProductToRestock(p)}
                        className="px-2.5 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-lg text-xs font-medium transition-colors"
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
          businessName={settings?.businessName || "Tharuwa Retail Store"}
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
