"use client";

import React, { useState, useEffect, useMemo, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import { formatCurrency, formatDate } from "@/lib/formatters";
import {
  Package,
  Plus,
  Search,
  Download,
  History,
  Edit,
  RefreshCw,
} from "lucide-react";
import ProductFormModal from "@/components/ProductFormModal";
import StockAdjustmentModal from "@/components/StockAdjustmentModal";

function InventoryContent() {
  const { user, permissions, settings, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [filterType, setFilterType] = useState<"all" | "low_stock">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  // Modals
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [adjustingProduct, setAdjustingProduct] = useState<any | null>(null);
  const [viewingHistoryProduct, setViewingHistoryProduct] = useState<any | null>(null);
  const [movements, setMovements] = useState<any[]>([]);
  const [loadingMovements, setLoadingMovements] = useState(false);

  const fetchInventory = useCallback(async () => {
    try {
      setLoading(true);
      const [prodRes, catRes] = await Promise.all([
        fetch("/api/inventory").then((r) => r.json()),
        fetch("/api/inventory/categories").then((r) => r.json()),
      ]);

      if (prodRes.products) setProducts(prodRes.products);
      if (catRes.categories) setCategories(catRes.categories);
    } catch (err) {
      console.error("Fetch inventory error:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    } else if (user) {
      fetchInventory();
    }
  }, [user, authLoading, router, fetchInventory]);

  const currency = settings?.currency || "Rs.";
  const canManage = Boolean(permissions?.canManageInventory);
  const canViewCost = Boolean(permissions?.canViewCostPrice);

  // Filter products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedCategory !== "ALL" && p.categoryId !== selectedCategory) return false;
      if (filterType === "low_stock" && p.quantityOnHand > p.lowStockThreshold) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = p.name.toLowerCase().includes(q);
        const matchSku = p.sku && p.sku.toLowerCase().includes(q);
        const matchBarcode = p.barcode && p.barcode.toLowerCase().includes(q);
        return matchName || matchSku || matchBarcode;
      }
      return true;
    });
  }, [products, selectedCategory, filterType, searchQuery]);

  const openStockHistory = async (product: any) => {
    setViewingHistoryProduct(product);
    setLoadingMovements(true);
    try {
      const res = await fetch(`/api/inventory/movements?productId=${product.id}`);
      const data = await res.json();
      if (data.movements) setMovements(data.movements);
    } catch (err) {
      console.error("Failed to load movements:", err);
    } finally {
      setLoadingMovements(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col">
      <Navbar />

      <main className="max-w-6xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-6 flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white flex items-center gap-2.5">
              <Package className="w-7 h-7 text-emerald-400" />
              <span>Stock & Inventory</span>
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Current quantities, restock adjustments, and item details.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchInventory}
              title="Refresh"
              className="p-2.5 rounded-xl bg-[#141417] hover:bg-zinc-800 border border-[#27272a] text-zinc-400 hover:text-white transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            {permissions?.canExportReports && (
              <a
                href="/api/reports/export?type=inventory"
                download
                className="flex items-center gap-2 px-3.5 py-2.5 bg-[#141417] hover:bg-zinc-800 border border-[#27272a] text-zinc-200 rounded-xl text-sm font-medium transition-colors"
              >
                <Download className="w-4 h-4 text-zinc-400" />
                <span>Export CSV</span>
              </a>
            )}

            {canManage && (
              <button
                onClick={() => {
                  setEditingProduct(null);
                  setShowProductModal(true);
                }}
                className="flex items-center gap-2 px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black rounded-xl text-sm font-semibold shadow-sm transition-all"
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>Add Item</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Strip */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Quick Tabs */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setFilterType("all")}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                filterType === "all"
                  ? "bg-zinc-200 text-black font-semibold"
                  : "bg-[#141417] text-zinc-400 hover:text-white border border-[#27272a]"
              }`}
            >
              All Items ({products.length})
            </button>
            <button
              onClick={() => setFilterType("low_stock")}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                filterType === "low_stock"
                  ? "bg-zinc-200 text-black font-semibold"
                  : "bg-[#141417] text-zinc-400 hover:text-white border border-[#27272a]"
              }`}
            >
              Needs Restock
            </button>
          </div>

          {/* Search Input */}
          <div className="relative sm:w-80">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search product name or SKU..."
              className="w-full pl-10 pr-3.5 py-2.5 bg-[#141417] border border-[#27272a] rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        {/* Clean Inventory Table */}
        <div className="bg-[#121215] border border-[#27272a] rounded-2xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#18181c] text-zinc-300 border-b border-[#27272a]">
                <tr>
                  <th className="py-3.5 px-4 font-semibold">Product</th>
                  <th className="py-3.5 px-4 font-semibold">Category</th>
                  <th className="py-3.5 px-4 font-semibold text-center">Stock on Hand</th>
                  {canViewCost && (
                    <th className="py-3.5 px-4 font-semibold text-right">Cost Price</th>
                  )}
                  <th className="py-3.5 px-4 font-semibold text-right">Selling Price</th>
                  <th className="py-3.5 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60 text-zinc-200">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-zinc-500 text-base">
                      Loading inventory items...
                    </td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-zinc-500 text-base">
                      No stock items match your search.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const isOut = p.quantityOnHand <= 0;
                    const isLow = p.quantityOnHand <= p.lowStockThreshold && !isOut;

                    return (
                      <tr key={p.id} className="hover:bg-zinc-800/30 transition-colors">
                        <td className="py-4 px-4">
                          <div className="font-semibold text-white text-base">{p.name}</div>
                          <div className="text-xs text-zinc-400 font-mono mt-0.5">
                            {p.sku || p.barcode || "No barcode"}
                          </div>
                        </td>

                        <td className="py-4 px-4 text-zinc-300 text-sm">
                          {p.category?.name}
                        </td>

                        <td className="py-4 px-4 text-center">
                          <span
                            className={`px-3 py-1.5 rounded-lg text-sm font-semibold inline-block ${
                              isOut
                                ? "bg-rose-500/15 text-rose-400"
                                : isLow
                                ? "bg-amber-500/15 text-amber-400"
                                : "bg-emerald-500/15 text-emerald-400"
                            }`}
                          >
                            {p.quantityOnHand} units
                          </span>
                        </td>

                        {canViewCost && (
                          <td className="py-4 px-4 text-right font-mono text-zinc-300 text-sm">
                            {formatCurrency(p.costPrice, currency)}
                          </td>
                        )}

                        <td className="py-4 px-4 text-right font-bold text-emerald-400 text-base">
                          {formatCurrency(p.sellingPrice, currency)}
                        </td>

                        <td className="py-4 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {canManage && (
                              <button
                                onClick={() => setAdjustingProduct(p)}
                                className="px-3 py-1.5 bg-zinc-800 hover:bg-emerald-600 hover:text-white text-zinc-200 rounded-lg text-sm font-medium transition-colors"
                              >
                                + Restock
                              </button>
                            )}

                            {canManage && (
                              <button
                                onClick={() => {
                                  setEditingProduct(p);
                                  setShowProductModal(true);
                                }}
                                title="Edit item"
                                className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                            )}

                            {canManage && (
                              <button
                                onClick={() => openStockHistory(p)}
                                title="History"
                                className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition-colors"
                              >
                                <History className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      {/* Product Form Modal (Add / Edit) */}
      {showProductModal && (
        <ProductFormModal
          product={editingProduct}
          categories={categories}
          currency={currency}
          canViewCostPrice={canViewCost}
          onClose={() => {
            setShowProductModal(false);
            setEditingProduct(null);
          }}
          onSuccess={() => {
            setShowProductModal(false);
            setEditingProduct(null);
            fetchInventory();
          }}
        />
      )}

      {/* Stock Adjustment Modal */}
      {adjustingProduct && (
        <StockAdjustmentModal
          product={adjustingProduct}
          currency={currency}
          canViewCostPrice={canViewCost}
          onClose={() => setAdjustingProduct(null)}
          onSuccess={() => {
            setAdjustingProduct(null);
            fetchInventory();
          }}
        />
      )}

      {/* Movement Audit History Modal */}
      {viewingHistoryProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
            <div className="p-4 border-b border-[#27272a] flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-white">Stock Changes History</h3>
                <p className="text-sm text-zinc-400">{viewingHistoryProduct.name}</p>
              </div>
              <button
                onClick={() => setViewingHistoryProduct(null)}
                className="text-zinc-400 hover:text-white p-1"
              >
                &times;
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto flex-1 divide-y divide-zinc-800/80">
              {loadingMovements ? (
                <div className="py-12 text-center text-zinc-500 text-sm">Loading history...</div>
              ) : movements.length === 0 ? (
                <div className="py-12 text-center text-zinc-500 text-sm">No recorded movements.</div>
              ) : (
                movements.map((m) => (
                  <div key={m.id} className="py-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white text-sm">
                        {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange} units ({m.type})
                      </span>
                      <span className="text-xs text-zinc-400">{formatDate(m.createdAt, true)}</span>
                    </div>
                    <div className="text-xs text-zinc-300 mt-1">
                      Stock: <span className="font-mono">{m.quantityBefore}</span> &rarr; <span className="font-mono">{m.quantityAfter}</span> &bull; By: {m.createdBy?.name || "System"}
                    </div>
                    {m.reason && (
                      <div className="text-xs text-zinc-400 italic mt-1">Note: {m.reason}</div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="p-4 border-t border-[#27272a] flex justify-end">
              <button
                onClick={() => setViewingHistoryProduct(null)}
                className="px-5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-sm font-medium transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function InventoryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#09090b] flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-500" />
        </div>
      }
    >
      <InventoryContent />
    </Suspense>
  );
}
