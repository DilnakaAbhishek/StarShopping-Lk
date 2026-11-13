"use client";

import React from "react";
import { formatCurrency, formatDate } from "@/lib/formatters";
import { Printer, X, CheckCircle } from "lucide-react";

interface ReceiptModalProps {
  sale: any;
  currency: string;
  businessName: string;
  receiptFooter?: string | null;
  onClose: () => void;
}

export default function ReceiptModal({
  sale,
  currency,
  businessName,
  receiptFooter,
  onClose,
}: ReceiptModalProps) {
  if (!sale) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#121215] border border-[#27272a] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Modal Top Bar */}
        <div className="p-4 border-b border-[#27272a] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CheckCircle className="w-5 h-5 text-emerald-400" />
            <span className="text-base font-semibold text-white">Sale Receipt</span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-3.5 py-2 bg-zinc-200 hover:bg-white text-black rounded-xl text-sm font-semibold shadow-sm transition-colors"
            >
              <Printer className="w-4 h-4" />
              <span>Print</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-zinc-400 hover:text-white rounded-xl transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Paper Container */}
        <div className="p-6 overflow-y-auto flex-1 flex justify-center bg-[#09090b]">
          <div
            id="printable-receipt"
            className="w-full max-w-sm bg-white text-black p-6 rounded-xl shadow-md font-mono text-sm leading-relaxed"
          >
            {/* Header */}
            <div className="text-center pb-3 border-b border-dashed border-gray-400 space-y-1">
              <h2 className="font-bold text-base tracking-tight text-gray-900 uppercase">
                {businessName || "startshopping"}
              </h2>
              <div className="text-xs text-gray-600">INTERNAL RETAIL SALE RECEIPT</div>
              <div className="text-xs text-gray-800 font-semibold mt-1">
                TRACKING / INVOICE: {sale.saleNumber}
              </div>
              <div className="text-xs text-gray-500">
                {formatDate(sale.createdAt, true)}
              </div>
              <div className="text-xs text-gray-500">
                Cashier: {sale.createdBy?.name || "Staff"}
              </div>
              {sale.status === "VOIDED" && (
                <div className="mt-2 py-1 px-2 bg-red-100 text-red-700 font-bold text-xs border border-red-300 rounded">
                  *** VOIDED TRANSACTION ***
                </div>
              )}
            </div>

            {/* Line Items */}
            <div className="py-3 border-b border-dashed border-gray-400 space-y-2">
              <div className="flex justify-between font-bold text-xs text-gray-600 pb-1 border-b border-gray-200">
                <span>ITEM / QTY</span>
                <span>TOTAL</span>
              </div>
              {sale.items?.map((item: any, idx: number) => {
                const hasPriceChange =
                  item.originalPrice &&
                  Math.abs(item.unitPrice - item.originalPrice) > 0.01;

                return (
                  <div key={idx} className="text-xs leading-tight">
                    <div className="flex justify-between font-semibold text-gray-900">
                      <span className="truncate pr-2">{item.productName}</span>
                      <span className="shrink-0 font-bold">
                        {formatCurrency(item.subtotal, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between text-xs text-gray-500 mt-0.5">
                      <span>
                        {item.quantity} x {formatCurrency(item.unitPrice, currency)}
                        {hasPriceChange && (
                          <span className="italic text-gray-400 ml-1">
                            (was {formatCurrency(item.originalPrice, currency)})
                          </span>
                        )}
                      </span>
                      {item.discount > 0 && (
                        <span className="text-red-600 font-medium">
                          -disc {formatCurrency(item.discount, currency)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Financial Summary */}
            <div className="py-3 border-b border-dashed border-gray-400 space-y-1.5 text-xs">
              <div className="flex justify-between text-gray-700">
                <span>Subtotal:</span>
                <span>{formatCurrency(sale.subtotal, currency)}</span>
              </div>

              {sale.totalDiscount > 0 && (
                <div className="flex justify-between text-red-600 font-medium">
                  <span>
                    Discount {sale.discountType === "PERCENT" ? `(${sale.discountValue}%)` : ""}:
                  </span>
                  <span>-{formatCurrency(sale.totalDiscount, currency)}</span>
                </div>
              )}

              <div className="flex justify-between font-bold text-base text-gray-900 pt-2 border-t border-gray-300">
                <span>NET TOTAL:</span>
                <span>{formatCurrency(sale.totalAmount, currency)}</span>
              </div>

              <div className="flex justify-between text-gray-600 pt-1 text-xs">
                <span>Payment Method:</span>
                <span className="font-semibold">{sale.paymentMethod}</span>
              </div>

              {sale.amountPaid > 0 && (
                <>
                  <div className="flex justify-between text-gray-600 text-xs">
                    <span>Amount Tendered:</span>
                    <span>{formatCurrency(sale.amountPaid, currency)}</span>
                  </div>
                  <div className="flex justify-between text-gray-900 font-bold text-xs">
                    <span>Change Given:</span>
                    <span>{formatCurrency(sale.changeGiven, currency)}</span>
                  </div>
                </>
              )}

              {sale.isManagerOverride && (
                <div className="text-[11px] text-amber-700 italic pt-1">
                  * Negative stock sold with manager override
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="text-center pt-3 text-xs text-gray-500">
              <p>{receiptFooter || "Thank you for shopping with us!"}</p>
              <p className="text-[10px] text-gray-400 mt-1">Computer Generated Receipt</p>
            </div>
          </div>
        </div>

        {/* Modal Bottom Close */}
        <div className="p-3 border-t border-[#27272a] bg-[#121215] flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-sm font-semibold transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

