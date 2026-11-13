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
  Filter,
  AlertTriangle,
  History,
  Edit,
  Download,
  CheckCircle,
  Archive,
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
  const [statusFilter, setStatusFilter] = useState<"all" | "low_stock" | "out_of_stock" | "archived">(
    (searchParams.get("filter") as any) || "all"
  );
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
      const includeArchived = statusFilter === "archived";
      const [prodRes, catRes] = await Promise.all([
        fetch(`/api/inventory?includeArchived=${includeArchived}`).then((r) => r.json()),
        fetch("/api/inventory/categories").then((r) => r.json()),
      ]);

      if (prodRes.products) setProducts(prodRes.products);
      if (catRes.categories) setCategories(catRes.categories);
    } catch (err) {
      console.error("Fetch inventory error:", err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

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
      // Category filter
      if (selectedCategory !== "ALL" && p.categoryId !== selectedCategory) return false;

      // Status filter
      if (statusFilter === "low_stock") {
        if (!(p.quantityOnHand > 0 && p.quantityOnHand <= p.lowStockThreshold)) return false;
      } else if (statusFilter === "out_of_stock") {
        if (p.quantityOnHand > 0) return false;
      } else if (statusFilter === "archived") {
        if (!p.isArchived) return false;
      } else if (statusFilter === "all") {
        if (p.isArchived) return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchName = p.name.toLowerCase().includes(q);
        const matchSku = p.sku && p.sku.toLowerCase().includes(q);
        const matchBarcode = p.barcode && p.barcode.toLowerCase().includes(q);
        return matchName || matchSku || matchBarcode;
      }

      return true;
    });
  }, [products, selectedCategory, statusFilter, searchQuery]);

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
    <div className="min-h-screen bg-[#07080a] text-slate-100 flex flex-col">
      <Navbar />

      <main className="max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-5 flex-1">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#1c2230]">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white flex items-center gap-2">
              <Package className="w-6 h-6 text-emerald-400" />
              <span>Inventory Management</span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Real-time stock on hand, restock alerts, and immutable movement audits.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={fetchInventory}
              title="Refresh Inventory"
              className="p-2 bg-[#121622] hover:bg-[#1a2130] border border-[#242c3d] rounded-lg text-slate-300 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            </button>

            {permissions?.canExportReports && (
              <a
                href="/api/reports/export?type=inventory"
                download
                className="flex items-center gap-1.5 px-3 py-2 bg-[#141926] hover:bg-[#1c2232] border border-[#242c3d] text-slate-200 rounded-lg text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" />
                <span>Export CSV</span>
              </a>
            )}

            {canManage && (
              <button
                onClick={() => {
                  setEditingProduct(null);
                  setShowProductModal(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold shadow-lg shadow-emerald-950/40 transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </button>
            )}
          </div>
        </div>

        {/* Filters and Search Strip */}
        <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto text-xs pb-1 md:pb-0">
            {[
              { id: "all", label: "Active Stock" },
              { id: "low_stock", label: "Low Stock Alert" },
              { id: "out_of_stock", label: "Out of Stock" },
              { id: "archived", label: "Archived" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition-colors ${
                  statusFilter === tab.id
                    ? "bg-emerald-600 text-white font-bold"
                    : "bg-[#141926] text-slate-300 hover:bg-[#1a2130] border border-[#242c3d]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search & Category Dropdown */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                <Search className="w-3.5 h-3.5" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, SKU, barcode..."
                className="w-full pl-9 pr-3 py-1.5 bg-[#080a0f] border border-[#242c3d] rounded-lg text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-2.5 py-1.5 bg-[#080a0f] border border-[#242c3d] rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Inventory Table */}
        <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#141924] text-slate-400 border-b border-[#1c2230]">
                <tr>
                  <th className="py-3 px-4 font-medium">Product / SKU</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium text-center">In Stock</th>
                  {canViewCost && (
                    <th className="py-3 px-4 font-medium text-right">Unit Cost</th>
                  )}
                  <th className="py-3 px-4 font-medium text-right">Selling Price</th>
                  {canViewCost && (
                    <th className="py-3 px-4 font-medium text-right">Gross Margin</th>
                  )}
                  <th className="py-3 px-4 font-medium text-center">Threshold</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1c2230] text-slate-200">
                {loading ? (
                  <tr>
                    <td colSpan={canViewCost ? 8 : 6} className="py-12 text-center text-slate-400">
                      Loading inventory records...
                    </td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={canViewCost ? 8 : 6} className="py-12 text-center text-slate-500">
                      No stock items found matching your filters.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const isOutOfStock = p.quantityOnHand <= 0;
                    const isLow = p.quantityOnHand <= p.lowStockThreshold && !isOutOfStock;
                    const margin =
                      p.costPrice !== undefined && p.sellingPrice > 0
                        ? ((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100
                        : null;

                    return (
                      <tr key={p.id} className="hover:bg-[#141926]/50 transition-colors">
                        {/* Name & SKU */}
                        <td className="py-3 px-4">
                          <div className="font-semibold text-white">{p.name}</div>
                          <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400 font-mono">
                            {p.sku && <span>SKU: {p.sku}</span>}
                            {p.barcode && <span>EAN: {p.barcode}</span>}
                            {p.supplier && canViewCost && <span>({p.supplier})</span>}
                          </div>
                        </td>

                        {/* Category */}
                        <td className="py-3 px-4 text-slate-300">
                          <span className="px-2 py-0.5 rounded text-[11px] bg-[#161c28] border border-[#242c3d]">
                            {p.category?.name || "Uncategorized"}
                          </span>
                        </td>

                        {/* Stock on Hand with Status Badge */}
                        <td className="py-3 px-4 text-center">
                          <span
                            className={`px-2.5 py-1 rounded-md text-xs font-bold font-mono inline-block ${
                              isOutOfStock
                                ? "bg-rose-500/15 text-rose-300 border border-rose-500/30"
                                : isLow
                                ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                : "bg-emerald-500/10 text-emerald-300 border border-emerald-500/20"
                            }`}
                          >
                            {p.quantityOnHand} units
                          </span>
                        </td>

                        {/* Cost Price (Restricted) */}
                        {canViewCost && (
                          <td className="py-3 px-4 text-right font-mono text-slate-300">
                            {formatCurrency(p.costPrice, currency)}
                          </td>
                        )}

                        {/* Selling Price */}
                        <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-400">
                          {formatCurrency(p.sellingPrice, currency)}
                        </td>

                        {/* Profit Margin (Restricted) */}
                        {canViewCost && (
                          <td className="py-3 px-4 text-right font-mono">
                            {margin !== null ? (
                              <span
                                className={`text-xs font-medium ${
                                  margin > 20
                                    ? "text-emerald-400"
                                    : margin > 5
                                    ? "text-amber-400"
                                    : "text-rose-400"
                                }`}
                              >
                                {margin.toFixed(1)}%
                              </span>
                            ) : (
                              "-"
                            )}
                          </td>
                        )}

                        {/* Low Stock Threshold */}
                        <td className="py-3 px-4 text-center text-slate-400 font-mono">
                          {p.lowStockThreshold}
                        </td>

                        {/* Actions */}
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {canManage && (
                              <button
                                onClick={() => setAdjustingProduct(p)}
                                title="Restock or record damaged/correction"
                                className="px-2 py-1 bg-[#1a2130] hover:bg-emerald-600 hover:text-white text-emerald-400 rounded text-[11px] font-semibold border border-[#242c3d] transition-colors"
                              >
                                Restock / Adjust
                              </button>
                            )}

                            {canManage && (
                              <button
                                onClick={() => {
                                  setEditingProduct(p);
                                  setShowProductModal(true);
                                }}
                                title="Edit product information"
                                className="p-1 text-slate-400 hover:text-white hover:bg-[#1a2130] rounded transition-colors"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                            )}

                            {canManage && (
                              <button
                                onClick={() => openStockHistory(p)}
                                title="View stock change history"
                                className="p-1 text-slate-400 hover:text-cyan-400 hover:bg-[#1a2130] rounded transition-colors"
                              >
                                <History className="w-3.5 h-3.5" />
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

      {/* Movement Audit History Drawer / Modal */}
      {viewingHistoryProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#0f131c] border border-[#242c3d] rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]">
            <div className="p-4 border-b border-[#1c2230] flex items-center justify-between bg-[#121622]">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-cyan-400" />
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Stock Movement History
                  </h3>
                  <p className="text-[11px] text-slate-400">{viewingHistoryProduct.name}</p>
                </div>
              </div>
              <button
                onClick={() => setViewingHistoryProduct(null)}
                className="p-1.5 text-slate-400 hover:text-white hover:bg-[#1a2130] rounded-lg transition-colors"
              >
                &times;
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 divide-y divide-[#1c2230]">
              {loadingMovements ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  Loading movements...
                </div>
              ) : movements.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-xs">
                  No movement history recorded yet for this product.
                </div>
              ) : (
                movements.map((m) => (
                  <div key={m.id} className="py-3 first:pt-0 last:pb-0 text-xs">
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                            m.quantityChange > 0
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          {m.type}
                        </span>
                        <span className="font-semibold text-white">
                          {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange} units
                        </span>
                      </div>
                      <span className="text-slate-400 text-[11px]">
                        {formatDate(m.createdAt, true)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-400 text-[11px]">
                      <span>
                        Quantity on hand: {m.quantityBefore} &rarr;{" "}
                        <strong className="text-white">{m.quantityAfter}</strong>
                      </span>
                      <span>By: {m.createdBy?.name || "System"}</span>
                    </div>

                    {m.reason && (
                      <div className="mt-1 text-[11px] text-slate-300 italic bg-[#141926] p-1.5 rounded">
                        Note: {m.reason} {m.reference && `(Ref: ${m.reference})`}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="p-3 border-t border-[#1c2230] bg-[#121622] flex justify-end">
              <button
                onClick={() => setViewingHistoryProduct(null)}
                className="px-4 py-1.5 bg-[#1a2130] text-slate-200 rounded-lg text-xs font-semibold hover:bg-[#242c3d]"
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
        <div className="min-h-screen bg-[#07080a] flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-500" />
        </div>
      }
    >
      <InventoryContent />
    </Suspense>
  );
}
