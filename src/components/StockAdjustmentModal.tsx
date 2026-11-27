"use client";

import React, { useState } from "react";
import { X, Plus, Package } from "lucide-react";

interface StockAdjustmentModalProps {
  product: any;
  currency: string;
  canViewCostPrice: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function StockAdjustmentModal({
  product,
  currency,
  canViewCostPrice,
  onClose,
  onSuccess,
}: StockAdjustmentModalProps) {
  const [quantity, setQuantity] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!product) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const qtyNum = parseFloat(quantity);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      setError("Please enter a valid positive quantity to add.");
      return;
    }

    const payload = {
      type: "RESTOCK",
      quantityChange: qtyNum,
      reason: "Restock inventory",
    };

    setLoading(true);
    try {
      const res = await fetch(`/api/inventory/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to update stock");
        return;
      }

      onSuccess();
    } catch {
      setError("Network error updating stock.");
    } finally {
      setLoading(false);
    }
  };

  const numQty = parseFloat(quantity) || 0;
  const projectedStock = product.quantityOnHand + numQty;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-sm sm:max-w-md overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-[#27272a] flex items-center justify-between bg-[#141417]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
              <Package className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-white">Restock Item</h3>
              <p className="text-xs text-zinc-400 truncate max-w-[220px] sm:max-w-xs">{product.name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1.5 rounded-lg hover:bg-zinc-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 text-sm">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          {/* Current & Projected Stock */}
          <div className="p-4 rounded-xl bg-[#09090b] border border-zinc-800 flex justify-between items-center">
            <div>
              <span className="text-zinc-400 text-xs block font-medium">Current Stock</span>
              <span className="text-lg font-bold text-white font-mono">{product.quantityOnHand} units</span>
            </div>
            <div className="text-right">
              <span className="text-zinc-400 text-xs block font-medium">After Restock</span>
              <span className="text-lg font-bold text-emerald-400 font-mono">
                {projectedStock} units
              </span>
            </div>
          </div>

          {/* Quantity to Add */}
          <div>
            <label className="block text-zinc-300 text-sm mb-1.5 font-medium">
              Quantity to Add *
            </label>
            <input
              type="number"
              step="any"
              min="0.01"
              required
              autoFocus
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="e.g. 10"
              className="w-full px-3.5 py-2.5 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-base focus:outline-none focus:border-emerald-500 font-mono"
            />
          </div>

          {/* Actions */}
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
              className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-semibold rounded-xl text-sm transition-colors flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>{loading ? "Saving..." : "Save Restock"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
