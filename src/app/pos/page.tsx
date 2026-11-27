"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Navbar from "@/components/Navbar";
import { formatCurrency } from "@/lib/formatters";
import {
  Search,
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  CheckCircle,
  AlertTriangle,
  RotateCcw,
  Tag,
  Check,
  Barcode,
} from "lucide-react";
import ReceiptModal from "@/components/ReceiptModal";

interface CartItem {
  product: any;
  quantity: number;
  unitPrice: number;
}

export default function PosPage() {
  const { user, permissions, settings, loading: authLoading } = useAuth();
  const router = useRouter();

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState(true);

  // Cart
  const [cart, setCart] = useState<CartItem[]>([]);
  const [showExtras, setShowExtras] = useState(false);
  const [discountAmount, setDiscountAmount] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "CARD" | "BANK_TRANSFER" | "OTHER"
  >("CASH");
  const [trackingNumber, setTrackingNumber] = useState<string>("");
  const [saleNotes, setSaleNotes] = useState<string>("");
  const [managerOverride, setManagerOverride] = useState<boolean>(false);

  // Feedback
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [completedSale, setCompletedSale] = useState<any | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [prodRes, catRes] = await Promise.all([
        fetch("/api/inventory").then((r) => r.json()),
        fetch("/api/inventory/categories").then((r) => r.json()),
      ]);

      if (prodRes.products) setProducts(prodRes.products);
      if (catRes.categories) setCategories(catRes.categories);
    } catch (err) {
      console.error("Failed to load inventory:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
    } else if (user) {
      loadData();
    }
  }, [user, authLoading, router]);

  const currency = settings?.currency || "Rs.";
  const canOverrideStock = Boolean(permissions?.canOverrideStock);

  // Filter products
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat =
        selectedCategory === "ALL" || p.categoryId === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.toLowerCase().includes(q));
      return matchCat && matchSearch && !p.isArchived;
    });
  }, [products, selectedCategory, searchQuery]);

  // Cart Actions
  const addToCart = (product: any) => {
    setErrorMessage(null);
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx].quantity += 1;
        return next;
      }
      return [
        ...prev,
        { product, quantity: 1, unitPrice: product.sellingPrice },
      ];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setCart(
      (prev) =>
        prev
          .map((i) => {
            if (i.product.id === productId) {
              const nextQty = i.quantity + delta;
              return nextQty > 0 ? { ...i, quantity: nextQty } : null;
            }
            return i;
          })
          .filter(Boolean) as CartItem[],
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setDiscountAmount("");
    setSaleNotes("");
    setManagerOverride(false);
    setErrorMessage(null);
  };

  // Totals
  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    [cart],
  );
  const discount = Math.min(
    subtotal,
    Math.max(0, parseFloat(discountAmount) || 0),
  );
  const netTotal = Math.max(0, subtotal - discount);

  // Check stock
  const stockDeficit = useMemo(
    () => cart.filter((i) => i.quantity > i.product.quantityOnHand),
    [cart],
  );
  const hasDeficit = stockDeficit.length > 0;

  // Complete Sale
  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (cart.length === 0) {
      setErrorMessage("Please select products to record a sale.");
      return;
    }

    if (hasDeficit && !managerOverride) {
      setErrorMessage(
        `Insufficient stock for: ${stockDeficit
          .map(
            (i) =>
              `${i.product.name} (Only ${i.product.quantityOnHand} available)`,
          )
          .join(", ")}.`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        items: cart.map((i) => ({
          productId: i.product.id,
          quantity: i.quantity,
          unitPrice: i.unitPrice,
        })),
        discountType: discount > 0 ? "FIXED" : "NONE",
        discountValue: discount,
        paymentMethod,
        amountPaid: netTotal,
        notes: saleNotes.trim() || undefined,
        managerOverride,
        trackingNumber: trackingNumber.trim() || undefined,
      };

      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Sale recording failed");
        return;
      }

      setCompletedSale(data.sale);
      setTrackingNumber("");
      clearCart();
      loadData();
    } catch {
      setErrorMessage("Network error while recording sale.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col md:flex-row">
      <Navbar />

      <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto p-4 sm:p-6 flex flex-col lg:flex-row gap-6">
        {/* LEFT COLUMN: Product Catalog (Simple, clean cards) */}
        <div className="flex-1 flex flex-col gap-4 min-w-0">
          {/* Search Bar */}
          <div className="relative">
            <Search className="w-5 h-5 text-zinc-400 absolute left-4 top-3.5" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search product or scan barcode..."
              className="w-full pl-12 pr-4 py-3 bg-[#141417] border border-[#27272a] rounded-xl text-base text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-4 top-3 text-sm text-zinc-400 hover:text-white"
              >
                Clear
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 text-sm">
            <button
              onClick={() => setSelectedCategory("ALL")}
              className={`px-3.5 py-2 rounded-xl whitespace-nowrap font-medium transition-colors ${
                selectedCategory === "ALL"
                  ? "bg-zinc-200 text-black font-semibold"
                  : "bg-[#141417] text-zinc-400 hover:text-white border border-[#27272a]"
              }`}
            >
              All ({products.length})
            </button>
            {categories.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedCategory(c.id)}
                className={`px-3.5 py-2 rounded-xl whitespace-nowrap font-medium transition-colors ${
                  selectedCategory === c.id
                    ? "bg-zinc-200 text-black font-semibold"
                    : "bg-[#141417] text-zinc-400 hover:text-white border border-[#27272a]"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          {/* Product Grid */}
          <div className="flex-1 overflow-y-auto max-h-[calc(100vh-230px)] pr-1">
            {loading ? (
              <div className="py-20 text-center text-zinc-500 text-base">
                Loading products...
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="bg-[#141417] border border-[#27272a] rounded-2xl p-12 text-center text-zinc-500 text-base">
                No products found. Try another search term.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
                {filteredProducts.map((p) => {
                  const inCart = cart.find((i) => i.product.id === p.id);
                  const isOut = p.quantityOnHand <= 0;

                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addToCart(p)}
                      className={`p-4 rounded-xl text-left border flex flex-col justify-between transition-all group relative active:scale-[0.98] ${
                        inCart
                          ? "bg-emerald-950/20 border-emerald-500/40"
                          : "bg-[#141417] border-[#27272a] hover:border-zinc-500"
                      }`}
                    >
                      {inCart && (
                        <span className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-emerald-500 text-black text-xs font-bold flex items-center justify-center">
                          {inCart.quantity}
                        </span>
                      )}

                      <div>
                        <span className="text-xs text-zinc-400 block truncate font-medium">
                          {p.category?.name}
                        </span>
                        <h4 className="text-base font-semibold text-zinc-100 mt-1 line-clamp-2">
                          {p.name}
                        </h4>
                      </div>

                      <div className="mt-4 pt-2.5 border-t border-zinc-800/80 flex items-center justify-between">
                        <span className="text-base font-bold text-emerald-400">
                          {formatCurrency(p.sellingPrice, currency)}
                        </span>
                        <span
                          className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
                            isOut
                              ? "bg-rose-500/15 text-rose-400"
                              : "bg-zinc-800 text-zinc-300"
                          }`}
                        >
                          {p.quantityOnHand} in stock
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Streamlined Cart Register */}
        <div className="w-full lg:w-96 shrink-0 bg-[#121215] border border-[#27272a] rounded-2xl flex flex-col shadow-xl">
          {/* Cart Header */}
          <div className="p-4 border-b border-[#27272a] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <ShoppingCart className="w-5 h-5 text-emerald-400" />
              <h3 className="text-base font-semibold text-white">
                Current Order
              </h3>
              <span className="text-sm text-zinc-400">({cart.length})</span>
            </div>

            {cart.length > 0 && (
              <button
                onClick={clearCart}
                className="text-xs text-zinc-400 hover:text-rose-400 flex items-center gap-1 font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* Cart Items */}
          <div className="p-4 flex-1 overflow-y-auto max-h-[340px] divide-y divide-zinc-800/60 space-y-3.5">
            {cart.length === 0 ? (
              <div className="py-16 text-center text-zinc-500 text-sm">
                Select items from the left to start a sale.
              </div>
            ) : (
              cart.map((item) => {
                const isOverStock = item.quantity > item.product.quantityOnHand;

                return (
                  <div key={item.product.id} className="pt-3 first:pt-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold text-white truncate">
                          {item.product.name}
                        </div>
                        <div className="text-xs text-zinc-400 mt-0.5">
                          {formatCurrency(item.unitPrice, currency)} each
                          {isOverStock && (
                            <span className="text-rose-400 ml-2 font-medium">
                              (Only {item.product.quantityOnHand} available)
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => removeFromCart(item.product.id)}
                        className="text-zinc-500 hover:text-rose-400 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between mt-2.5">
                      {/* Quantity Stepper */}
                      <div className="flex items-center border border-zinc-700 rounded-lg overflow-hidden bg-zinc-900">
                        <button
                          type="button"
                          onClick={() => updateQty(item.product.id, -1)}
                          className="px-3 py-1.5 text-zinc-400 hover:text-white transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-sm font-bold text-white">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(item.product.id, 1)}
                          className="px-3 py-1.5 text-zinc-400 hover:text-white transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Line Subtotal */}
                      <div className="text-sm font-bold text-zinc-100">
                        {formatCurrency(
                          item.quantity * item.unitPrice,
                          currency,
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Checkout Controls */}
          <form
            onSubmit={handleCheckout}
            className="p-4 border-t border-[#27272a] bg-[#141417] rounded-b-2xl space-y-3.5"
          >
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-sm text-rose-300">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Tracking / Order # Input */}
            <div>
              <label className="block text-xs text-zinc-300 font-semibold mb-1.5 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Barcode className="w-3.5 h-3.5 text-zinc-400" />
                  Tracking / Order Number
                </span>
                <span className="text-[11px] text-zinc-500 font-normal">
                  Leave blank to auto-generate
                </span>
              </label>
              <input
                type="text"
                placeholder="e.g. TRK-9921 or courier #"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-xl text-white text-sm font-mono placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Optional Discount Toggle */}
            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={() => setShowExtras(!showExtras)}
                className="text-zinc-400 hover:text-zinc-200 flex items-center gap-1.5 text-xs font-medium"
              >
                <Tag className="w-3.5 h-3.5" />
                <span>
                  {showExtras ? "Hide options" : "+ Add discount / note"}
                </span>
              </button>

              {discount > 0 && (
                <span className="text-sm text-rose-400 font-semibold">
                  -{formatCurrency(discount, currency)}
                </span>
              )}
            </div>

            {showExtras && (
              <div className="p-3.5 bg-zinc-900/60 rounded-xl space-y-2.5 border border-zinc-800 text-sm animate-in fade-in">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1 font-medium">
                    Discount Amount ({currency})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder="e.g. 50"
                    value={discountAmount}
                    onChange={(e) => setDiscountAmount(e.target.value)}
                    className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-lg text-white text-sm focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-zinc-400 mb-1 font-medium">
                    Sale Note (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Regular customer"
                    value={saleNotes}
                    onChange={(e) => setSaleNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-[#09090b] border border-zinc-700 rounded-lg text-white text-sm focus:outline-none"
                  />
                </div>
              </div>
            )}

            {/* Insufficient Stock Warning */}
            {hasDeficit && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-sm text-amber-300">
                <div className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4" />
                  <span>Some items exceed available stock.</span>
                </div>
                {canOverrideStock ? (
                  <label className="flex items-center gap-2 mt-2 cursor-pointer text-zinc-200">
                    <input
                      type="checkbox"
                      checked={managerOverride}
                      onChange={(e) => setManagerOverride(e.target.checked)}
                      className="rounded border-zinc-700 text-emerald-500"
                    />
                    <span>Authorize override as Manager</span>
                  </label>
                ) : (
                  <p className="text-xs text-zinc-400 mt-1">
                    Ask store manager to authorize sale.
                  </p>
                )}
              </div>
            )}

            {/* Total Display */}
            <div className="pt-2 border-t border-zinc-800 flex items-center justify-between">
              <span className="text-sm text-zinc-400 font-medium">
                Total to Pay
              </span>
              <span className="text-2xl font-black text-white">
                {formatCurrency(netTotal, currency)}
              </span>
            </div>

            {/* Big Complete Button */}
            <button
              type="submit"
              disabled={
                submitting ||
                cart.length === 0 ||
                (hasDeficit && !managerOverride)
              }
              className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black font-bold rounded-xl text-base transition-all flex items-center justify-center gap-2 shadow-sm"
            >
              {submitting ? (
                <span>Recording Sale...</span>
              ) : (
                <>
                  <Check className="w-5 h-5 stroke-[2.5]" />
                  <span>Complete Sale</span>
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      {/* Receipt Modal */}
      {completedSale && (
        <ReceiptModal
          sale={completedSale}
          currency={currency}
          businessName={settings?.businessName || "startshopping"}
          receiptFooter={settings?.receiptFooter}
          onClose={() => setCompletedSale(null)}
        />
      )}
    </div>
  );
}
