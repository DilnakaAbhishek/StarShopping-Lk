"use client";

import React, { useState } from "react";
import { formatCurrency } from "@/lib/formatters";
import { X, PackageCheck, AlertCircle, ArrowRight } from "lucide-react";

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
  const [type, setType] = useState<
    "RESTOCK" | "ADJUSTMENT_DAMAGE" | "ADJUSTMENT_CORRECTION" | "ADJUSTMENT_EXPIRED" | "RETURN"
  >("RESTOCK");
  const [quantity, setQuantity] = useState<string>("");
  const [unitCost, setUnitCost] = useState<string>(
    product.costPrice ? String(product.costPrice) : ""
  );
  const [reason, setReason] = useState<string>("");
  const [reference, setReference] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!product) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const qtyNum = parseFloat(quantity);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      setError("Please enter a valid positive quantity.");
      return;
    }

    if (!reason.trim()) {
      setError("Please enter a reason or note for this stock change.");
      return;
    }

    let signedChange = qtyNum;
    if (type === "ADJUSTMENT_DAMAGE" || type === "ADJUSTMENT_EXPIRED") {
      signedChange = -qtyNum;
    }

    const payload: any = {
      type,
      quantityChange: signedChange,
      reason: reason.trim(),
      reference: reference.trim() || undefined,
    };

    if (type === "RESTOCK" && canViewCostPrice && unitCost) {
      const costNum = parseFloat(unitCost);
      if (!isNaN(costNum) && costNum >= 0) {
        payload.unitCost = costNum;
      }
    }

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

  const isDeduction = type === "ADJUSTMENT_DAMAGE" || type === "ADJUSTMENT_EXPIRED";
  const numQty = parseFloat(quantity) || 0;
  const projectedStock = isDeduction
    ? product.quantityOnHand - numQty
    : product.quantityOnHand + numQty;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-[#27272a] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Stock Adjustment</h3>
            <p className="text-xs text-zinc-400">{product.name}</p>
          </div>
          <button
            onClick={onClose}
            className="text-zinc-400 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs">
          {error && (
            <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300">
              {error}
            </div>
          )}

          {/* Current & Projected Stock */}
          <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex justify-between">
            <div>
              <span className="text-zinc-500 text-[11px] block">Current Stock</span>
              <span className="text-base font-bold text-white">{product.quantityOnHand} units</span>
            </div>
            <div className="text-right">
              <span className="text-zinc-500 text-[11px] block">After Change</span>
              <span className={`text-base font-bold ${projectedStock < 0 ? "text-rose-400" : "text-emerald-400"}`}>
                {projectedStock} units
              </span>
            </div>
          </div>

          {/* Action Type */}
          <div>
            <label className="block text-zinc-400 mb-1.5 font-medium">Type of Adjustment</label>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: "RESTOCK", label: "Restock (+)" },
                { id: "ADJUSTMENT_DAMAGE", label: "Damaged (-)" },
                { id: "ADJUSTMENT_EXPIRED", label: "Expired (-)" },
                { id: "ADJUSTMENT_CORRECTION", label: "Stock Count Correction" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setType(opt.id as any)}
                  className={`p-2 rounded-xl text-left border transition-colors ${
                    type === opt.id
                      ? "bg-zinc-200 text-black font-semibold border-white"
                      : "bg-[#141417] text-zinc-400 border-zinc-800 hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Quantity */}
          <div>
            <label className="block text-zinc-400 mb-1 font-medium">
              Quantity {isDeduction ? "to Deduct" : "to Add"} *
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
              className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Reason */}
          <div>
            <label className="block text-zinc-400 mb-1 font-medium">
              Reason / Delivery Note *
            </label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Arrived from supplier / damaged pack"
              className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-xs focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 bg-zinc-800 text-zinc-300 rounded-xl text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-semibold rounded-xl text-xs"
            >
              {loading ? "Saving..." : "Save Stock Change"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
