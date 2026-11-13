"use client";

import React, { useState, useEffect } from "react";
import { X, Package, AlertCircle } from "lucide-react";

interface ProductFormModalProps {
  product?: any | null; // if editing
  categories: any[];
  currency: string;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ProductFormModal({
  product,
  categories,
  currency,
  onClose,
  onSuccess,
}: ProductFormModalProps) {
  const isEditing = Boolean(product);

  const [name, setName] = useState(product?.name || "");
  const [sku, setSku] = useState(product?.sku || "");
  const [barcode, setBarcode] = useState(product?.barcode || "");
  const [categoryId, setCategoryId] = useState(product?.categoryId || categories[0]?.id || "");
  const [quantityOnHand, setQuantityOnHand] = useState(
    product ? String(product.quantityOnHand) : "0"
  );
  const [costPrice, setCostPrice] = useState(
    product?.costPrice !== undefined ? String(product.costPrice) : "0"
  );
  const [sellingPrice, setSellingPrice] = useState(
    product ? String(product.sellingPrice) : "0"
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    product ? String(product.lowStockThreshold) : "5"
  );
  const [supplier, setSupplier] = useState(product?.supplier || "");
  const [notes, setNotes] = useState(product?.notes || "");
  const [isArchived, setIsArchived] = useState(Boolean(product?.isArchived));

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!categoryId && categories.length > 0) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Product name is required.");
      return;
    }

    if (!categoryId) {
      setError("Category is required.");
      return;
    }

    const sellPriceNum = parseFloat(sellingPrice);
    if (isNaN(sellPriceNum) || sellPriceNum < 0) {
      setError("Please provide a valid selling price.");
      return;
    }

    const costPriceNum = parseFloat(costPrice) || 0;
    const thresholdNum = parseFloat(lowStockThreshold) || 5;

    setLoading(true);

    try {
      if (isEditing) {
        // Update product metadata (cost price, sell price, details)
        const payload: any = {
          name: name.trim(),
          sku: sku.trim() || null,
          barcode: barcode.trim() || null,
          categoryId,
          costPrice: costPriceNum,
          sellingPrice: sellPriceNum,
          lowStockThreshold: thresholdNum,
          supplier: supplier.trim() || null,
          notes: notes.trim() || null,
          isArchived,
        };

        const res = await fetch(`/api/inventory/${product.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Failed to update product");
          return;
        }
      } else {
        // Create new product
        const qtyNum = parseFloat(quantityOnHand) || 0;
        const payload = {
          name: name.trim(),
          sku: sku.trim() || null,
          barcode: barcode.trim() || null,
          categoryId,
          quantityOnHand: qtyNum,
          costPrice: costPriceNum,
          sellingPrice: sellPriceNum,
          lowStockThreshold: thresholdNum,
          supplier: supplier.trim() || null,
          notes: notes.trim() || null,
        };

        const res = await fetch("/api/inventory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Failed to create product");
          return;
        }
      }

      onSuccess();
    } catch {
      setError("Network error while saving product details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#0f131c] border border-[#242c3d] rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-4 border-b border-[#1c2230] flex items-center justify-between bg-[#121622]">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">
              {isEditing ? `Edit Product: ${product.name}` : "Add New Stock Item"}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-[#1a2130] rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Product Name */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Product Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ceylon Tea 200g, Sunlight Soap 115g"
              className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Category & Low Stock Threshold */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Category *
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Low-Stock Alert Threshold *
              </label>
              <input
                type="number"
                min="0"
                required
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* SKU & Barcode */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                SKU (Stock Keeping Unit)
              </label>
              <input
                type="text"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="e.g. TEA-200G"
                className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Barcode / EAN (Optional)
              </label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="e.g. 4791024000084"
                className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Pricing: Purchase Cost & Selling Price */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Purchase Cost ({currency})
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="400.00"
                className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Retail Selling Price ({currency}) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="500.00"
                className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white font-mono focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {isEditing ? "Stock on Hand" : "Initial Stock Quantity"}
              </label>
              <input
                type="number"
                step="any"
                disabled={isEditing} // edits to stock must go through StockAdjustment to preserve audit history!
                value={quantityOnHand}
                onChange={(e) => setQuantityOnHand(e.target.value)}
                className={`w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none ${
                  isEditing ? "opacity-60 cursor-not-allowed" : "focus:border-emerald-500"
                }`}
              />
              {isEditing && (
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Use &apos;Restock&apos; button to adjust existing stock.
                </div>
              )}
            </div>
          </div>

          {/* Supplier & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Supplier (Optional)
              </label>
              <input
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="e.g. Ceylon Cold Stores PLC"
                className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Notes / Shelf Location (Optional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Aisle 2, Top Shelf"
                className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Archived Toggle */}
          {isEditing && (
            <div className="p-3 rounded-lg bg-[#141926] border border-[#242c3d] flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-white">Archive Product</div>
                <div className="text-[10px] text-slate-400">
                  Archived products are hidden from the POS register but preserved in sales history.
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={isArchived}
                  onChange={(e) => setIsArchived(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-rose-600" />
              </label>
            </div>
          )}

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 bg-[#161b26] hover:bg-[#1e2434] text-slate-300 rounded-lg text-xs font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-md transition-all"
            >
              {loading ? "Saving..." : isEditing ? "Save Changes" : "Create Product"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

