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
      setError("Please enter a clear reason or explanation for this stock change.");
      return;
    }

    // Determine sign: reductions for damage & expired, restock is positive, correction depends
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
      setError("Network error while submitting stock adjustment.");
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#0f131c] border border-[#242c3d] rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="p-4 border-b border-[#1c2230] flex items-center justify-between bg-[#121622]">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-white">Stock Adjustment & Restock</h3>
              <p className="text-[11px] text-slate-400">{product.name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-[#1a2130] rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Current Stock Preview Card */}
          <div className="p-3 rounded-xl bg-[#141926] border border-[#242c3d] flex items-center justify-between">
            <div>
              <div className="text-[11px] text-slate-400">Current Stock on Hand</div>
              <div className="text-lg font-bold text-white">
                {product.quantityOnHand}{" "}
                <span className="text-xs font-normal text-slate-400">units</span>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] text-slate-400">After Adjustment</div>
              <div
                className={`text-lg font-bold ${
                  projectedStock < 0 ? "text-rose-400" : "text-emerald-400"
                }`}
              >
                {projectedStock}{" "}
                <span className="text-xs font-normal text-slate-400">units</span>
              </div>
            </div>
          </div>

          {/* Movement Type */}
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Adjustment Type
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {[
                { id: "RESTOCK", label: "Restock (+)", desc: "New supplier delivery" },
                { id: "ADJUSTMENT_DAMAGE", label: "Damaged (-)", desc: "Broken / spoiled" },
                { id: "ADJUSTMENT_EXPIRED", label: "Expired (-)", desc: "Past expiry date" },
                { id: "ADJUSTMENT_CORRECTION", label: "Stocktake Correction", desc: "Physical count audit" },
                { id: "RETURN", label: "Customer Return (+)", desc: "Restocked item" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setType(opt.id as any)}
                  className={`p-2 rounded-lg text-left border transition-all ${
                    type === opt.id
                      ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-300"
                      : "bg-[#121622] border-[#242c3d] text-slate-300 hover:bg-[#181e2e]"
                  }`}
                >
                  <div className="text-xs font-semibold">{opt.label}</div>
                  <div className="text-[10px] text-slate-400">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Quantity & Unit Cost */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Quantity {isDeduction ? "to Deduct" : "to Add"} *
              </label>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g. 10"
                className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            {type === "RESTOCK" && canViewCostPrice && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  New Purchase Unit Cost ({currency})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  placeholder="e.g. 450.00"
                  className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}
          </div>

          {/* Reference & Reason */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Reference / Invoice # (Optional)
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="e.g. PO-102 or BILL-441"
                className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Reason / Note (Required for Audit) *
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Weekly restock from Unilever"
                className="w-full px-3 py-2 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Confirmation Notice */}
          <div className="p-3 rounded-lg bg-[#141926] border border-[#242c3d] text-[11px] text-slate-400">
            Stock movements are permanently recorded with your account timestamp. Inventory history is never overwritten.
          </div>

          {/* Modal Actions */}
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
              className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-md transition-all flex items-center gap-1.5"
            >
              {loading ? "Recording..." : "Confirm & Save Stock"}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

