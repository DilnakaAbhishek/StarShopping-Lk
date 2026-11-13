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
      <div className="bg-[#0f131c] border border-[#242c3d] rounded-2xl w-full max-w-md overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Modal Top Bar */}
        <div className="p-4 border-b border-[#1c2230] flex items-center justify-between bg-[#121622]">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-400" />
            <span className="text-sm font-semibold text-white">Sale Receipt</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-white hover:bg-[#1a2130] rounded-lg transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Paper Container */}
        <div className="p-6 overflow-y-auto flex-1 flex justify-center bg-[#07080a]">
          <div
            id="printable-receipt"
            className="w-full max-w-sm bg-white text-black p-5 rounded-lg shadow-md font-mono text-xs leading-relaxed"
          >
            {/* Header */}
            <div className="text-center pb-3 border-b border-dashed border-gray-400 space-y-0.5">
              <h2 className="font-bold text-sm tracking-tight text-gray-900 uppercase">
                {businessName}
              </h2>
              <div className="text-[10px] text-gray-600">INTERNAL RETAIL SALE RECEIPT</div>
              <div className="text-[10px] text-gray-800 font-semibold mt-1">
                INVOICE: {sale.saleNumber}
              </div>
              <div className="text-[9px] text-gray-500">
                {formatDate(sale.createdAt, true)}
              </div>
              <div className="text-[9px] text-gray-500">
                Cashier: {sale.createdBy?.name || "Staff"}
              </div>
              {sale.status === "VOIDED" && (
                <div className="mt-2 py-0.5 px-2 bg-red-100 text-red-700 font-bold text-xs border border-red-300">
                  *** VOIDED TRANSACTION ***
                </div>
              )}
            </div>

            {/* Line Items */}
            <div className="py-3 border-b border-dashed border-gray-400 space-y-2">
              <div className="flex justify-between font-bold text-[10px] text-gray-600 pb-1 border-b border-gray-200">
                <span>ITEM / QTY</span>
                <span>TOTAL</span>
              </div>
              {sale.items?.map((item: any, idx: number) => {
                const hasPriceChange =
                  item.originalPrice &&
                  Math.abs(item.unitPrice - item.originalPrice) > 0.01;

                return (
                  <div key={idx} className="text-[11px] leading-tight">
                    <div className="flex justify-between font-medium text-gray-900">
                      <span className="truncate pr-2">{item.productName}</span>
                      <span className="shrink-0 font-semibold">
                        {formatCurrency(item.subtotal, currency)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[10px] text-gray-500">
                      <span>
                        {item.quantity} x {formatCurrency(item.unitPrice, currency)}
                        {hasPriceChange && (
                          <span className="italic text-gray-400 ml-1">
                            (was {formatCurrency(item.originalPrice, currency)})
                          </span>
                        )}
                      </span>
                      {item.discount > 0 && (
                        <span className="text-red-600">
                          -disc {formatCurrency(item.discount, currency)}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Financial Summary */}
            <div className="py-3 border-b border-dashed border-gray-400 space-y-1 text-[11px]">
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

              <div className="flex justify-between font-bold text-sm text-gray-900 pt-1.5 border-t border-gray-300">
                <span>NET TOTAL:</span>
                <span>{formatCurrency(sale.totalAmount, currency)}</span>
              </div>

              <div className="flex justify-between text-gray-600 pt-1 text-[10px]">
                <span>Payment Method:</span>
                <span className="font-semibold">{sale.paymentMethod}</span>
              </div>

              {sale.amountPaid > 0 && (
                <>
                  <div className="flex justify-between text-gray-600 text-[10px]">
                    <span>Amount Tendered:</span>
                    <span>{formatCurrency(sale.amountPaid, currency)}</span>
                  </div>
                  <div className="flex justify-between text-gray-900 font-semibold text-[10px]">
                    <span>Change Given:</span>
                    <span>{formatCurrency(sale.changeGiven, currency)}</span>
                  </div>
                </>
              )}

              {sale.isManagerOverride && (
                <div className="text-[9px] text-amber-700 italic pt-1">
                  * Negative stock sold with manager override
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="text-center pt-3 text-[10px] text-gray-500">
              <p>{receiptFooter || "Thank you for your business!"}</p>
              <p className="text-[8px] text-gray-400 mt-1">Computer Generated Receipt</p>
            </div>
          </div>
        </div>

        {/* Modal Bottom Close */}
        <div className="p-3 border-t border-[#1c2230] bg-[#121622] flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#1a2130] hover:bg-[#242c3d] text-slate-200 rounded-lg text-xs font-semibold transition-colors"
          >
            Done / Close
          </button>
        </div>
      </div>
    </div>
  );
}

