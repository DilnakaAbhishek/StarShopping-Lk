import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { getPermissions } from "@/types";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canViewFinancials) {
    return NextResponse.json(
      { error: "Forbidden: Not authorized to view profit and loss reports" },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(req.url);
  const period = searchParams.get("period") || "today"; // today, yesterday, this_week, this_month, last_30_days, custom
  const customStart = searchParams.get("startDate");
  const customEnd = searchParams.get("endDate");

  // Determine date boundaries
  const now = new Date();
  let start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  let end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

  if (period === "yesterday") {
    start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
    end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);
  } else if (period === "this_week") {
    const day = now.getDay();
    const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Monday
    const weekStart = new Date(now);
    weekStart.setDate(diff);
    weekStart.setHours(0, 0, 0, 0);
    start = weekStart;
    end = new Date();
  } else if (period === "this_month") {
    start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    end = new Date();
  } else if (period === "last_30_days") {
    start = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    start.setHours(0, 0, 0, 0);
    end = new Date();
  } else if (period === "custom" && customStart && customEnd) {
    const parsedStart = new Date(`${customStart}T00:00:00.000Z`);
    const parsedEnd = new Date(`${customEnd}T23:59:59.999Z`);
    if (!isNaN(parsedStart.getTime()) && !isNaN(parsedEnd.getTime())) {
      start = parsedStart;
      end = parsedEnd;
    }
  }

  try {
    // 1. Fetch completed sales in period
    const sales = await prisma.sale.findMany({
      where: {
        createdAt: { gte: start, lte: end },
        status: "COMPLETED",
      },
      include: {
        items: true,
      },
      orderBy: { createdAt: "asc" },
    });

    // 2. Fetch voided sales in period
    const voidedSalesCount = await prisma.sale.count({
      where: {
        createdAt: { gte: start, lte: end },
        status: "VOIDED",
      },
    });

    // 3. Fetch active expenses in period
    const expenses = await prisma.expense.findMany({
      where: {
        date: { gte: start, lte: end },
        isVoided: false,
      },
      orderBy: { date: "asc" },
    });

    // Compute sales & profit metrics
    let totalSalesRevenue = 0;
    let totalGrossSubtotal = 0;
    let totalDiscountsGiven = 0;
    let totalCogs = 0;
    let itemsWithEstimatedCostCount = 0;

    const paymentMethodBreakdown: Record<string, number> = {
      CASH: 0,
      CARD: 0,
      BANK_TRANSFER: 0,
      OTHER: 0,
    };

    const productSalesMap = new Map<string, { name: string; quantity: number; revenue: number }>();

    for (const sale of sales) {
      totalGrossSubtotal += sale.subtotal;
      totalDiscountsGiven += sale.totalDiscount;
      totalSalesRevenue += sale.totalAmount;
      totalCogs += sale.totalCost;

      // Payment method grouping
      const method = sale.paymentMethod in paymentMethodBreakdown ? sale.paymentMethod : "OTHER";
      paymentMethodBreakdown[method] = (paymentMethodBreakdown[method] || 0) + sale.totalAmount;

      for (const item of sale.items) {
        if (item.isCostEstimated) {
          itemsWithEstimatedCostCount += 1;
        }

        const existingProd = productSalesMap.get(item.productId) || {
          name: item.productName,
          quantity: 0,
          revenue: 0,
        };
        existingProd.quantity += item.quantity;
        existingProd.revenue += item.subtotal;
        productSalesMap.set(item.productId, existingProd);
      }
    }

    const grossProfit = totalSalesRevenue - totalCogs;
    const grossMarginPercent = totalSalesRevenue > 0 ? (grossProfit / totalSalesRevenue) * 100 : 0;

    // Expenses breakdown
    let totalOperatingExpenses = 0;
    let totalCashOutflows = 0;
    let totalOtherCashInflows = 0;
    const expenseCategoryBreakdown: Record<string, number> = {};

    for (const exp of expenses) {
      if (exp.type === "EXPENSE") {
        totalOperatingExpenses += exp.amount;
        expenseCategoryBreakdown[exp.category] = (expenseCategoryBreakdown[exp.category] || 0) + exp.amount;
      } else if (exp.type === "CASH_OUTFLOW") {
        totalCashOutflows += exp.amount;
        expenseCategoryBreakdown[exp.category] = (expenseCategoryBreakdown[exp.category] || 0) + exp.amount;
      } else if (exp.type === "CASH_INFLOW") {
        totalOtherCashInflows += exp.amount;
      }
    }

    // Net Profit: Gross Profit - Operating Expenses
    const netProfit = grossProfit - totalOperatingExpenses;

    // Net Cash Movement: (Cash Sales + Inflows) - (Operating Expenses + Cash Outflows paid in cash)
    const netCashMovement =
      (paymentMethodBreakdown["CASH"] || 0) +
      totalOtherCashInflows -
      (totalOperatingExpenses + totalCashOutflows);

    // Top selling products sorted by quantity
    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5);

    // 4. Current Stock Valuation & Alerts
    const allProducts = await prisma.product.findMany({
      where: { isArchived: false },
      include: { category: true },
    });

    let inventoryValuationCost = 0;
    let inventoryValuationRetail = 0;
    let totalStockUnits = 0;
    const lowStockItems: any[] = [];
    const outOfStockItems: any[] = [];

    for (const p of allProducts) {
      const units = Math.max(0, p.quantityOnHand);
      totalStockUnits += units;
      inventoryValuationCost += units * p.costPrice;
      inventoryValuationRetail += units * p.sellingPrice;

      if (p.quantityOnHand <= 0) {
        outOfStockItems.push({
          id: p.id,
          name: p.name,
          sku: p.sku,
          category: p.category.name,
          quantityOnHand: p.quantityOnHand,
          lowStockThreshold: p.lowStockThreshold,
          costPrice: p.costPrice,
          sellingPrice: p.sellingPrice,
        });
      } else if (p.quantityOnHand <= p.lowStockThreshold) {
        lowStockItems.push({
          id: p.id,
          name: p.name,
          sku: p.sku,
          category: p.category.name,
          quantityOnHand: p.quantityOnHand,
          lowStockThreshold: p.lowStockThreshold,
          costPrice: p.costPrice,
          sellingPrice: p.sellingPrice,
        });
      }
    }

    return NextResponse.json({
      period,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      summary: {
        completedSalesCount: sales.length,
        voidedSalesCount,
        grossSalesSubtotal: totalGrossSubtotal,
        discountsGiven: totalDiscountsGiven,
        salesRevenue: totalSalesRevenue,
        cogs: totalCogs,
        grossProfit,
        grossMarginPercent,
        operatingExpenses: totalOperatingExpenses,
        otherCashOutflows: totalCashOutflows,
        otherCashInflows: totalOtherCashInflows,
        netProfit,
        netCashMovement,
        hasEstimatedCosts: itemsWithEstimatedCostCount > 0,
        estimatedCostLineItemsCount: itemsWithEstimatedCostCount,
      },
      paymentMethods: paymentMethodBreakdown,
      expenseCategories: expenseCategoryBreakdown,
      topProducts,
      inventoryStatus: {
        totalProductsCount: allProducts.length,
        totalStockUnits,
        valuationAtCost: inventoryValuationCost,
        valuationAtRetail: inventoryValuationRetail,
        potentialProfit: inventoryValuationRetail - inventoryValuationCost,
        lowStockCount: lowStockItems.length,
        outOfStockCount: outOfStockItems.length,
        lowStockItems,
        outOfStockItems,
      },
    });
  } catch (error) {
    console.error("Report summary error:", error);
    return NextResponse.json({ error: "Failed to generate report" }, { status: 500 });
  }
}

