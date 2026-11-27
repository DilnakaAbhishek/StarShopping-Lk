import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getPermissions } from "@/types";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canExportReports) {
    return NextResponse.json({ error: "Forbidden: Not permitted to export reports" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") || "sales"; // "sales" | "inventory" | "expenses"
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");

  const nowStr = new Date().toISOString().slice(0, 10);

  if (type === "sales") {
    const where: any = {};
    if (startDate || endDate) {
      where.createdAt = {};
      if (startDate) {
        const d = new Date(`${startDate}T00:00:00.000Z`);
        if (!isNaN(d.getTime())) where.createdAt.gte = d;
      }
      if (endDate) {
        const d = new Date(`${endDate}T23:59:59.999Z`);
        if (!isNaN(d.getTime())) where.createdAt.lte = d;
      }
    }

    const sales = await prisma.sale.findMany({
      where,
      include: {
        items: true,
        createdBy: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    const headers = [
      "Invoice Number",
      "Date",
      "Status",
      "Cashier",
      "Payment Method",
      "Subtotal (Rs.)",
      "Discount (Rs.)",
      "Total Amount (Rs.)",
      "Cost of Goods (Rs.)",
      "Gross Profit (Rs.)",
      "Items Count",
    ];

    const rows = sales.map((s) => [
      s.saleNumber,
      s.createdAt.toISOString().replace("T", " ").slice(0, 19),
      s.status,
      `"${s.createdBy?.name || "System"}"`,
      s.paymentMethod,
      s.subtotal.toFixed(2),
      s.totalDiscount.toFixed(2),
      s.totalAmount.toFixed(2),
      s.totalCost.toFixed(2),
      s.grossProfit.toFixed(2),
      s.items.length,
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    return new NextResponse(csvContent, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="sales-report-${nowStr}.csv"`,
      },
    });
  }

  if (type === "inventory") {
    const products = await prisma.product.findMany({
      include: { category: true },
      orderBy: { name: "asc" },
    });

    const headers = [
      "Product Name",
      "SKU",
      "Barcode",
      "Category",
      "Stock on Hand",
      "Unit Cost Price (Rs.)",
      "Unit Selling Price (Rs.)",
      "Total Valuation at Cost (Rs.)",
      "Total Valuation at Retail (Rs.)",
      "Low Stock Threshold",
      "Stock Status",
      "Supplier",
    ];

    const rows = products.map((p) => {
      let status = "NORMAL";
      if (p.quantityOnHand <= 0) status = "OUT_OF_STOCK";
      else if (p.quantityOnHand <= p.lowStockThreshold) status = "LOW_STOCK";
      if (p.isArchived) status = "ARCHIVED";

      const valCost = p.quantityOnHand * p.costPrice;
      const valRetail = p.quantityOnHand * p.sellingPrice;

      return [
        `"${p.name.replace(/"/g, '""')}"`,
        p.sku || "",
        p.barcode || "",
        `"${(p.category?.name || "General").replace(/"/g, '""')}"`,
        p.quantityOnHand,
        p.costPrice.toFixed(2),
        p.sellingPrice.toFixed(2),
        valCost.toFixed(2),
        valRetail.toFixed(2),
        p.lowStockThreshold,
        status,
        `"${(p.supplier || "").replace(/"/g, '""')}"`,
      ];
    });

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    return new NextResponse(csvContent, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="inventory-valuation-${nowStr}.csv"`,
      },
    });
  }

  if (type === "expenses") {
    const where: any = { isVoided: false };
    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        const d = new Date(`${startDate}T00:00:00.000Z`);
        if (!isNaN(d.getTime())) where.date.gte = d;
      }
      if (endDate) {
        const d = new Date(`${endDate}T23:59:59.999Z`);
        if (!isNaN(d.getTime())) where.date.lte = d;
      }
    }

    const expenses = await prisma.expense.findMany({
      where,
      include: { createdBy: { select: { name: true } } },
      orderBy: { date: "desc" },
    });

    const headers = [
      "Expense Number",
      "Date",
      "Category",
      "Type",
      "Amount (Rs.)",
      "Payment Method",
      "Receipt Ref",
      "Recorded By",
      "Notes",
    ];

    const rows = expenses.map((e) => [
      e.expenseNumber,
      e.date.toISOString().slice(0, 10),
      e.category,
      e.type,
      e.amount.toFixed(2),
      e.paymentMethod,
      `"${e.receiptRef || ""}"`,
      `"${e.createdBy?.name || "System"}"`,
      `"${(e.notes || "").replace(/"/g, '""')}"`,
    ]);

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");

    return new NextResponse(csvContent, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="expenses-report-${nowStr}.csv"`,
      },
    });
  }

  return NextResponse.json({ error: "Invalid report export type" }, { status: 400 });
}

