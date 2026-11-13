"use client";

import React, { useState } from "react";
import { X } from "lucide-react";

interface ProductFormModalProps {
  product?: any | null;
  categories?: any[];
  currency: string;
  canViewCostPrice?: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function ProductFormModal({
  product,
  currency,
  canViewCostPrice = true,
  onClose,
  onSuccess,
}: ProductFormModalProps) {
  const isEditing = Boolean(product);

  const [name, setName] = useState(product?.name || "");
  const [quantityOnHand, setQuantityOnHand] = useState(
    product ? String(product.quantityOnHand) : "0"
  );
  const [costPrice, setCostPrice] = useState(
    product?.costPrice !== undefined ? String(product.costPrice) : "0"
  );
  const [sellingPrice, setSellingPrice] = useState(
    product ? String(product.sellingPrice) : ""
  );
  const [lowStockThreshold, setLowStockThreshold] = useState(
    product ? String(product.lowStockThreshold) : "5"
  );

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Product name is required.");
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
        const payload: any = {
          name: name.trim(),
          sellingPrice: sellPriceNum,
          lowStockThreshold: thresholdNum,
        };
        if (canViewCostPrice) {
          payload.costPrice = costPriceNum;
        }

        const res = await fetch(`/api/inventory/${product.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const d = await res.json();
          setError(d.error || "Failed to update item");
          return;
        }
      } else {
        const qtyNum = parseFloat(quantityOnHand) || 0;
        const payload: any = {
          name: name.trim(),
          quantityOnHand: qtyNum,
          sellingPrice: sellPriceNum,
          lowStockThreshold: thresholdNum,
        };
        if (canViewCostPrice) {
          payload.costPrice = costPriceNum;
        }

        const res = await fetch("/api/inventory", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) {
          const d = await res.json();
          setError(d.error || "Failed to add item");
          return;
        }
      }

      onSuccess();
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-[#27272a] flex items-center justify-between">
          <h3 className="text-base font-semibold text-white">
            {isEditing ? `Edit Item: ${product.name}` : "Add New Stock Item"}
          </h3>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1.5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-sm">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-zinc-300 text-sm font-medium mb-1.5">Product Name *</label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ceylon Tea 200g"
              className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className={`grid ${canViewCostPrice ? "grid-cols-2" : "grid-cols-1"} gap-3 sm:gap-4`}>
            <div>
              <label className="block text-zinc-300 text-sm font-medium mb-1.5">Selling Price ({currency}) *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="450.00"
                className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white font-semibold text-emerald-400 text-base focus:outline-none"
              />
            </div>

            {canViewCostPrice && (
              <div>
                <label className="block text-zinc-300 text-sm font-medium mb-1.5">Purchase Cost ({currency})</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                  placeholder="380.00"
                  className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div>
              <label className="block text-zinc-300 text-sm font-medium mb-1.5">
                {isEditing ? "Current Stock" : "Initial Stock Quantity"}
              </label>
              <input
                type="number"
                step="any"
                disabled={isEditing}
                value={quantityOnHand}
                onChange={(e) => setQuantityOnHand(e.target.value)}
                className={`w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-sm ${
                  isEditing ? "opacity-50 cursor-not-allowed" : "focus:outline-none"
                }`}
              />
            </div>

            <div>
              <label className="block text-zinc-300 text-sm font-medium mb-1.5">Low-Stock Alert Level</label>
              <input
                type="number"
                min="0"
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-sm focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-sm font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-semibold rounded-xl text-sm transition-colors"
            >
              {loading ? "Saving..." : isEditing ? "Save Changes" : "Create Item"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
