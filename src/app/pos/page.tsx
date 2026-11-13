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
  Edit2,
  Lock,
  ArrowRight,
  Filter,
} from "lucide-react";
import ReceiptModal from "@/components/ReceiptModal";

interface CartItem {
  product: any;
  quantity: number;
  unitPrice: number; // actual sold price
  isPriceOverridden: boolean;
  itemDiscount: number;
}

export default function PosPage() {
  const { user, permissions, settings, loading: authLoading } = useAuth();
  const router = useRouter();

  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [loading, setLoading] = useState(true);

  // Cart State
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountType, setDiscountType] = useState<"NONE" | "FIXED" | "PERCENT">("NONE");
  const [discountValue, setDiscountValue] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<"CASH" | "CARD" | "BANK_TRANSFER" | "OTHER">("CASH");
  const [amountPaid, setAmountPaid] = useState<string>("");
  const [saleNotes, setSaleNotes] = useState<string>("");
  const [managerOverride, setManagerOverride] = useState<boolean>(false);
  const [managerOverrideNote, setManagerOverrideNote] = useState<string>("");

  // Modals & Feedback
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [completedSale, setCompletedSale] = useState<any | null>(null);

  // Fetch product catalog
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
  const canOverridePrice = Boolean(permissions?.canOverridePrice);
  const canOverrideStock = Boolean(permissions?.canOverrideStock);

  // Filter products by category & search term
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCat = selectedCategory === "ALL" || p.categoryId === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.barcode && p.barcode.toLowerCase().includes(q));
      return matchCat && matchSearch && !p.isArchived;
    });
  }, [products, selectedCategory, searchQuery]);

  // Cart operations
  const addToCart = (product: any) => {
    setErrorMessage(null);
    setCart((prev) => {
      const existingIdx = prev.findIndex((item) => item.product.id === product.id);
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx].quantity += 1;
        return next;
      } else {
        return [
          ...prev,
          {
            product,
            quantity: 1,
            unitPrice: product.sellingPrice,
            isPriceOverridden: false,
            itemDiscount: 0,
          },
        ];
      }
    });
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.product.id === productId) {
            const nextQty = item.quantity + delta;
            return nextQty > 0 ? { ...item, quantity: nextQty } : null;
          }
          return item;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const setExactQuantity = (productId: string, value: string) => {
    const qty = parseFloat(value);
    if (isNaN(qty) || qty <= 0) return;
    setCart((prev) =>
      prev.map((item) =>
        item.product.id === productId ? { ...item, quantity: qty } : item
      )
    );
  };

  const updatePrice = (productId: string, newPriceStr: string) => {
    if (!canOverridePrice) return;
    const price = parseFloat(newPriceStr);
    if (isNaN(price) || price < 0) return;

    setCart((prev) =>
      prev.map((item) => {
        if (item.product.id === productId) {
          const isOverridden = Math.abs(price - item.product.sellingPrice) > 0.01;
          return {
            ...item,
            unitPrice: price,
            isPriceOverridden: isOverridden,
          };
        }
        return item;
      })
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  };

  const clearCart = () => {
    setCart([]);
    setDiscountType("NONE");
    setDiscountValue("");
    setAmountPaid("");
    setSaleNotes("");
    setManagerOverride(false);
    setManagerOverrideNote("");
    setErrorMessage(null);
  };

  // Calculations
  const cartSubtotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
  }, [cart]);

  const totalDiscount = useMemo(() => {
    const val = parseFloat(discountValue) || 0;
    if (discountType === "PERCENT") {
      return (cartSubtotal * Math.min(100, Math.max(0, val))) / 100;
    } else if (discountType === "FIXED") {
      return Math.min(cartSubtotal, Math.max(0, val));
    }
    return 0;
  }, [cartSubtotal, discountType, discountValue]);

  const netTotal = Math.max(0, cartSubtotal - totalDiscount);

  const tendered = parseFloat(amountPaid) || 0;
  const changeDue = tendered > netTotal ? tendered - netTotal : 0;

  // Stock availability check
  const stockIssues = useMemo(() => {
    return cart.filter((item) => item.quantity > item.product.quantityOnHand);
  }, [cart]);

  const hasStockDeficit = stockIssues.length > 0;

  // Handle Checkout / Sale Submission
  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (cart.length === 0) {
      setErrorMessage("Cart is empty. Add products to record a sale.");
      return;
    }

    if (hasStockDeficit && !managerOverride) {
      setErrorMessage(
        `Insufficient stock for: ${stockIssues
          .map((i) => `'${i.product.name}' (In stock: ${i.product.quantityOnHand})`)
          .join(", ")}. Authorized manager override is required.`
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
          discount: i.itemDiscount,
        })),
        discountType,
        discountValue: parseFloat(discountValue) || 0,
        paymentMethod,
        amountPaid: tendered > 0 ? tendered : netTotal,
        notes: saleNotes.trim() || undefined,
        managerOverride,
        managerOverrideNote: managerOverrideNote.trim() || undefined,
      };

      const res = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || "Sale failed");
        return;
      }

      // Show receipt modal
      setCompletedSale(data.sale);
      clearCart();
      // Reload inventory counts
      loadData();
    } catch {
      setErrorMessage("Network error processing sale transaction.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#07080a] text-slate-100 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-5 flex flex-col lg:flex-row gap-5">
        {/* LEFT COLUMN: Product Catalog & Search (Staff never needs to type names) */}
        <div className="flex-1 flex flex-col gap-4 min-w-0">
          {/* Search & Filter Bar */}
          <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl p-3.5 space-y-3">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Search className="w-4 h-4" />
              </div>
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Scan barcode or search by product name, SKU..."
                className="w-full pl-10 pr-4 py-2.5 bg-[#080a0f] border border-[#242c3d] rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-xs text-slate-400 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
              <button
                onClick={() => setSelectedCategory("ALL")}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-colors ${
                  selectedCategory === "ALL"
                    ? "bg-emerald-600 text-white font-semibold"
                    : "bg-[#141926] text-slate-300 hover:bg-[#1a2130] border border-[#242c3d]"
                }`}
              >
                All Products ({products.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-colors ${
                    selectedCategory === cat.id
                      ? "bg-emerald-600 text-white font-semibold"
                      : "bg-[#141926] text-slate-300 hover:bg-[#1a2130] border border-[#242c3d]"
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Product Grid / Catalog Selection */}
          <div className="flex-1 overflow-y-auto max-h-[calc(100vh-270px)] pr-1">
            {loading ? (
              <div className="py-20 text-center text-slate-400">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-emerald-500 mx-auto mb-3" />
                <span>Loading catalog items...</span>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="bg-[#0f131c] border border-[#1c2230] rounded-xl p-12 text-center text-slate-400">
                <Filter className="w-8 h-8 mx-auto text-slate-600 mb-2" />
                <p className="text-sm font-medium">No products match your search.</p>
                <p className="text-xs text-slate-500 mt-1">Try another keyword or category.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {filteredProducts.map((p) => {
                  const inCartItem = cart.find((i) => i.product.id === p.id);
                  const isOutOfStock = p.quantityOnHand <= 0;
                  const isLow = p.quantityOnHand <= p.lowStockThreshold && !isOutOfStock;

                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addToCart(p)}
                      className={`p-3 rounded-xl text-left border flex flex-col justify-between transition-all group relative active:scale-[0.98] ${
                        inCartItem
                          ? "bg-emerald-950/20 border-emerald-500/50 shadow-sm"
                          : "bg-[#0f131c] border-[#1c2230] hover:border-slate-600 hover:bg-[#141926]"
                      }`}
                    >
                      {inCartItem && (
                        <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500 text-black">
                          {inCartItem.quantity} in cart
                        </span>
                      )}

                      <div>
                        <div className="text-[10px] font-mono text-slate-400 truncate">
                          {p.sku || p.category?.name}
                        </div>
                        <h4 className="text-xs font-semibold text-slate-100 mt-1 line-clamp-2 group-hover:text-emerald-300 transition-colors">
                          {p.name}
                        </h4>
                      </div>

                      <div className="mt-3 pt-2 border-t border-[#1c2230]/60 flex items-center justify-between">
                        <span className="text-sm font-bold text-emerald-400">
                          {formatCurrency(p.sellingPrice, currency)}
                        </span>

                        <span
                          className={`text-[10px] font-mono font-medium px-1.5 py-0.5 rounded ${
                            isOutOfStock
                              ? "bg-rose-500/15 text-rose-300"
                              : isLow
                              ? "bg-amber-500/15 text-amber-300"
                              : "bg-[#182030] text-slate-400"
                          }`}
                        >
                          {p.quantityOnHand} left
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: POS Cart & Checkout Register */}
        <div className="w-full lg:w-[420px] shrink-0 bg-[#0f131c] border border-[#1c2230] rounded-xl flex flex-col shadow-2xl">
          {/* Cart Header */}
          <div className="p-3.5 border-b border-[#1c2230] flex items-center justify-between bg-[#121622] rounded-t-xl">
            <div className="flex items-center gap-2">
              <ShoppingCart className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">Current Sale Order</h3>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#1a2130] text-emerald-400 border border-[#242c3d]">
                {cart.length}
              </span>
            </div>

            {cart.length > 0 && (
              <button
                onClick={clearCart}
                className="text-[11px] text-slate-400 hover:text-rose-400 flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Cart Items List */}
          <div className="p-3 flex-1 overflow-y-auto max-h-[300px] divide-y divide-[#1c2230] space-y-2">
            {cart.length === 0 ? (
              <div className="py-16 text-center text-slate-500 text-xs">
                <ShoppingCart className="w-8 h-8 mx-auto text-slate-700 mb-2" />
                Click products on the left or scan barcodes to add items.
              </div>
            ) : (
              cart.map((item) => {
                const isOverStock = item.quantity > item.product.quantityOnHand;

                return (
                  <div key={item.product.id} className="pt-2 first:pt-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">
                          {item.product.name}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                          <span>Stock: {item.product.quantityOnHand}</span>
                          {isOverStock && (
                            <span className="text-rose-400 font-bold flex items-center gap-0.5">
                              <AlertTriangle className="w-3 h-3" /> Insufficient stock!
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        onClick={() => removeFromCart(item.product.id)}
                        className="text-slate-500 hover:text-rose-400 p-1 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Price, Stepper & Subtotal row */}
                    <div className="flex items-center justify-between gap-2 mt-2">
                      {/* Price input (editable if authorized) */}
                      <div className="flex items-center gap-1">
                        {canOverridePrice ? (
                          <div className="flex items-center gap-1 bg-[#080a0f] border border-[#242c3d] rounded px-1.5 py-0.5">
                            <span className="text-[10px] text-slate-500">{currency}</span>
                            <input
                              type="number"
                              step="any"
                              value={item.unitPrice}
                              onChange={(e) => updatePrice(item.product.id, e.target.value)}
                              className="w-14 bg-transparent text-xs text-white font-mono focus:outline-none"
                            />
                            {item.isPriceOverridden && (
                              <span className="text-[9px] text-amber-400 font-bold">Adj</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-300 font-mono">
                            {formatCurrency(item.unitPrice, currency)}
                          </span>
                        )}
                      </div>

                      {/* Quantity Stepper */}
                      <div className="flex items-center border border-[#242c3d] rounded-lg overflow-hidden bg-[#080a0f]">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product.id, -1)}
                          className="px-2 py-1 text-slate-400 hover:text-white hover:bg-[#1a2130]"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          step="any"
                          value={item.quantity}
                          onChange={(e) => setExactQuantity(item.product.id, e.target.value)}
                          className="w-10 text-center bg-transparent text-xs font-semibold text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product.id, 1)}
                          className="px-2 py-1 text-slate-400 hover:text-white hover:bg-[#1a2130]"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Line Subtotal */}
                      <div className="text-right font-bold text-xs text-white">
                        {formatCurrency(item.quantity * item.unitPrice, currency)}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Checkout Controls Form */}
          <form onSubmit={handleCheckout} className="p-3.5 border-t border-[#1c2230] bg-[#121622] space-y-3">
            {errorMessage && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 flex items-start gap-2 text-xs text-rose-300">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Discount selector (Percentage or Fixed) */}
            <div>
              <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
                <span>Discount</span>
                <div className="flex gap-1 text-[11px]">
                  {(["NONE", "FIXED", "PERCENT"] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        setDiscountType(type);
                        if (type === "NONE") setDiscountValue("");
                      }}
                      className={`px-2 py-0.5 rounded ${
                        discountType === type
                          ? "bg-emerald-600 text-white font-bold"
                          : "bg-[#182030] text-slate-400 hover:bg-[#20283c]"
                      }`}
                    >
                      {type === "NONE" ? "0%" : type === "FIXED" ? `${currency} Flat` : "% Off"}
                    </button>
                  ))}
                </div>
              </div>

              {discountType !== "NONE" && (
                <div className="relative mt-1">
                  <input
                    type="number"
                    step="any"
                    min="0"
                    placeholder={discountType === "PERCENT" ? "e.g. 10%" : "e.g. 150"}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(e.target.value)}
                    className="w-full px-3 py-1.5 bg-[#080a0f] border border-[#242c3d] rounded-lg text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                  <div className="absolute inset-y-0 right-2 flex items-center text-xs text-rose-400 font-semibold pointer-events-none">
                    -{formatCurrency(totalDiscount, currency)}
                  </div>
                </div>
              )}
            </div>

            {/* Payment Method Selector (Manual Internal Record) */}
            <div>
              <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
                <span>Payment Settlement (Manual Record)</span>
                <span className="text-[10px] text-slate-500 font-mono">No gateway needed</span>
              </div>
              <div className="grid grid-cols-4 gap-1.5 text-xs">
                {(["CASH", "CARD", "BANK_TRANSFER", "OTHER"] as const).map((method) => (
                  <button
                    key={method}
                    type="button"
                    onClick={() => setPaymentMethod(method)}
                    className={`py-1.5 px-1 rounded-lg font-medium text-center transition-all ${
                      paymentMethod === method
                        ? "bg-emerald-500/20 border border-emerald-500 text-emerald-300 font-bold"
                        : "bg-[#161b26] border border-[#242c3d] text-slate-300 hover:bg-[#1c2230]"
                    }`}
                  >
                    {method === "BANK_TRANSFER" ? "Bank" : method === "CARD" ? "Card (Manual)" : method}
                  </button>
                ))}
              </div>
            </div>

            {/* Cash Tendered & Change */}
            {paymentMethod === "CASH" && (
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="block text-[11px] text-slate-400 mb-1">Cash Received</label>
                  <input
                    type="number"
                    step="any"
                    value={amountPaid}
                    onChange={(e) => setAmountPaid(e.target.value)}
                    placeholder={netTotal > 0 ? String(netTotal) : "0"}
                    className="w-full px-2.5 py-1.5 bg-[#080a0f] border border-[#242c3d] rounded-lg text-white font-mono focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="flex flex-col justify-end">
                  <div className="text-[11px] text-slate-400">Change Due</div>
                  <div className="text-sm font-bold text-emerald-400 font-mono py-1.5">
                    {formatCurrency(changeDue, currency)}
                  </div>
                </div>
              </div>
            )}

            {/* Negative Stock Manager Override Checkbox */}
            {hasStockDeficit && (
              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 space-y-1.5">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span className="text-xs font-semibold text-amber-300">
                    Stock Warning: Items exceed stock
                  </span>
                </div>
                {canOverrideStock ? (
                  <>
                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer pt-1">
                      <input
                        type="checkbox"
                        checked={managerOverride}
                        onChange={(e) => setManagerOverride(e.target.checked)}
                        className="rounded border-slate-700 text-emerald-600 focus:ring-0"
                      />
                      <span>Authorize sale override as Store Manager</span>
                    </label>
                    {managerOverride && (
                      <input
                        type="text"
                        placeholder="Manager note (e.g. stock arrived, uncounted)"
                        value={managerOverrideNote}
                        onChange={(e) => setManagerOverrideNote(e.target.value)}
                        className="w-full px-2 py-1 text-xs bg-[#080a0f] border border-amber-500/40 rounded text-white"
                      />
                    )}
                  </>
                ) : (
                  <div className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Lock className="w-3 h-3 text-slate-500" />
                    Manager authorization required to proceed with negative stock.
                  </div>
                )}
              </div>
            )}

            {/* Totals Summary */}
            <div className="pt-2 border-t border-[#1c2230] space-y-1 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Subtotal:</span>
                <span>{formatCurrency(cartSubtotal, currency)}</span>
              </div>
              {totalDiscount > 0 && (
                <div className="flex justify-between text-rose-400">
                  <span>Discount:</span>
                  <span>-{formatCurrency(totalDiscount, currency)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-white pt-1">
                <span>Net Total:</span>
                <span className="text-emerald-400 text-lg">
                  {formatCurrency(netTotal, currency)}
                </span>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={submitting || cart.length === 0 || (hasStockDeficit && !managerOverride)}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-lg text-sm shadow-lg shadow-emerald-950/40 transition-all flex items-center justify-center gap-2"
            >
              {submitting ? (
                <span>Deducting Stock & Saving...</span>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>Confirm & Deduct Stock ({formatCurrency(netTotal, currency)})</span>
                </>
              )}
            </button>
          </form>
        </div>
      </main>

      {/* Completed Sale Receipt Modal */}
      {completedSale && (
        <ReceiptModal
          sale={completedSale}
          currency={currency}
          businessName={settings?.businessName || "Tharuwa Retail Store"}
          receiptFooter={settings?.receiptFooter}
          onClose={() => setCompletedSale(null)}
        />
      )}
    </div>
  );
}

