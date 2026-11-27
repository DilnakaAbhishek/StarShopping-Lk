import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getClientIp } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getPermissions } from "@/types";

const saleItemInputSchema = z.object({
  productId: z.string().min(1, "Product is required"),
  quantity: z.number().positive("Quantity must be greater than zero"),
  unitPrice: z.number().min(0, "Price cannot be negative").optional(),
  discount: z.number().min(0).default(0),
});

const saleCreateSchema = z.object({
  saleNumber: z.string().trim().optional().nullable(),
  trackingNumber: z.string().trim().optional().nullable(),
  items: z.array(saleItemInputSchema).min(1, "At least one product must be added to the sale"),
  discountType: z.enum(["NONE", "PERCENT", "FIXED"]).default("NONE"),
  discountValue: z.number().min(0).default(0),
  paymentMethod: z.enum(["CASH", "CARD", "BANK_TRANSFER", "SPLIT", "OTHER"]).default("CASH"),
  amountPaid: z.number().min(0).default(0),
  notes: z.string().trim().optional().nullable(),
  managerOverride: z.boolean().default(false),
  managerOverrideNote: z.string().trim().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim();
  const status = searchParams.get("status"); // "COMPLETED" | "VOIDED" | "ALL"
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const limit = parseInt(searchParams.get("limit") || "50", 10);
  const page = parseInt(searchParams.get("page") || "1", 10);

  try {
    const where: any = {};

    if (status && status !== "ALL") {
      where.status = status;
    }

    if (search) {
      where.saleNumber = { contains: search };
    }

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

    const [sales, totalCount] = await Promise.all([
      prisma.sale.findMany({
        where,
        include: {
          items: true,
          createdBy: { select: { id: true, name: true, username: true } },
        },
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: (page - 1) * limit,
      }),
      prisma.sale.count({ where }),
    ]);

    // Data-level security: sanitize profit & cost if user is STAFF
    const sanitizedSales = sales.map((sale) => {
      const isPrivileged = perms.canViewFinancials;
      return {
        ...sale,
        totalCost: isPrivileged ? sale.totalCost : undefined,
        grossProfit: isPrivileged ? sale.grossProfit : undefined,
        items: sale.items.map((item) => ({
          ...item,
          unitCost: isPrivileged ? item.unitCost : undefined,
          totalCost: isPrivileged ? item.totalCost : undefined,
          grossProfit: isPrivileged ? item.grossProfit : undefined,
        })),
      };
    });

    return NextResponse.json({
      sales: sanitizedSales,
      totalCount,
      page,
      totalPages: Math.ceil(totalCount / limit),
    });
  } catch (error) {
    console.error("Fetch sales error:", error);
    return NextResponse.json({ error: "Failed to fetch sales" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canRecordSale) {
    return NextResponse.json({ error: "Forbidden: Not permitted to record sales" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  try {
    const body = await req.json();
    const result = saleCreateSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const {
      items,
      discountType,
      discountValue,
      paymentMethod,
      amountPaid,
      notes,
      managerOverride,
      managerOverrideNote,
      trackingNumber,
      saleNumber: inputSaleNumber,
    } = result.data;

    // Check manager authorization if managerOverride is requested
    if (managerOverride && !perms.canOverrideStock) {
      return NextResponse.json(
        { error: "Only an authorized store manager or owner can approve negative stock override." },
        { status: 403 }
      );
    }

    // Execute atomic transaction for sale + stock deduction + movement audit
    const createdSale = await prisma.$transaction(async (tx) => {
      // 1. Fetch current product states
      const productIds = items.map((i) => i.productId);
      const products = await tx.product.findMany({
        where: { id: { in: productIds } },
      });

      const productMap = new Map(products.map((p) => [p.id, p]));

      let itemsSubtotal = 0;
      let totalCostSum = 0;
      let priceOverridesCount = 0;
      const preparedItems: any[] = [];
      const stockUpdates: { product: any; qtyToDeduct: number; before: number; after: number }[] = [];

      for (const item of items) {
        const product = productMap.get(item.productId);
        if (!product) {
          throw new Error(`Product with ID '${item.productId}' not found in inventory.`);
        }

        if (product.isArchived) {
          throw new Error(`Product '${product.name}' is archived and cannot be sold.`);
        }

        // Stock availability verification
        const availableStock = product.quantityOnHand;
        const requestedQty = item.quantity;

        if (requestedQty > availableStock) {
          if (!managerOverride) {
            throw new Error(
              `Insufficient stock for '${product.name}'. In stock: ${availableStock}, Requested: ${requestedQty}. Manager override required.`
            );
          }
        }

        // Determine unit price and check price override authorization
        const finalUnitPrice = item.unitPrice !== undefined ? item.unitPrice : product.sellingPrice;
        if (Math.abs(finalUnitPrice - product.sellingPrice) > 0.001) {
          priceOverridesCount++;
          if (!perms.canOverridePrice && !managerOverride) {
            throw new Error(
              `You are not authorized to alter the selling price for '${product.name}'. Catalog price: Rs. ${product.sellingPrice}.`
            );
          }
        }

        const itemDiscount = item.discount || 0;
        const lineSubtotal = Math.max(0, requestedQty * finalUnitPrice - itemDiscount);
        const lineCost = requestedQty * product.costPrice;
        const lineProfit = lineSubtotal - lineCost;
        const isCostEstimated = product.costPrice <= 0;

        itemsSubtotal += lineSubtotal;
        totalCostSum += lineCost;

        preparedItems.push({
          productId: product.id,
          productName: product.name,
          quantity: requestedQty,
          unitCost: product.costPrice, // Immutable snapshot
          originalPrice: product.sellingPrice,
          unitPrice: finalUnitPrice,
          discount: itemDiscount,
          subtotal: lineSubtotal,
          totalCost: lineCost,
          grossProfit: lineProfit,
          isCostEstimated,
        });

        stockUpdates.push({
          product,
          qtyToDeduct: requestedQty,
          before: availableStock,
          after: availableStock - requestedQty,
        });
      }

      // Calculate global transaction discount
      let calculatedDiscount = 0;
      if (discountType === "PERCENT") {
        calculatedDiscount = (itemsSubtotal * Math.min(100, Math.max(0, discountValue))) / 100;
      } else if (discountType === "FIXED") {
        calculatedDiscount = Math.min(itemsSubtotal, Math.max(0, discountValue));
      }

      const finalTotalAmount = Math.max(0, itemsSubtotal - calculatedDiscount);
      const overallGrossProfit = finalTotalAmount - totalCostSum;

      // Determine tracking / invoice number
      let saleNumber = (trackingNumber || inputSaleNumber || "").trim();

      if (saleNumber) {
        const existing = await tx.sale.findUnique({
          where: { saleNumber },
        });
        if (existing) {
          throw new Error(`Tracking / Invoice number '${saleNumber}' already exists.`);
        }
      } else {
        const today = new Date();
        const datePrefix = today.toISOString().slice(0, 10).replace(/-/g, "");
        const countToday = await tx.sale.count({
          where: {
            createdAt: {
              gte: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
            },
          },
        });
        let candidate = `INV-${datePrefix}-${String(countToday + 1).padStart(4, "0")}`;
        let suffix = 1;
        while (await tx.sale.findUnique({ where: { saleNumber: candidate } })) {
          candidate = `INV-${datePrefix}-${String(countToday + 1 + suffix).padStart(4, "0")}`;
          suffix++;
        }
        saleNumber = candidate;
      }

      const change = amountPaid > 0 ? Math.max(0, amountPaid - finalTotalAmount) : 0;

      // Create Sale Record
      const newSale = await tx.sale.create({
        data: {
          saleNumber,
          subtotal: itemsSubtotal,
          discountType,
          discountValue,
          totalDiscount: calculatedDiscount,
          totalAmount: finalTotalAmount,
          totalCost: totalCostSum,
          grossProfit: overallGrossProfit,
          paymentMethod,
          amountPaid: amountPaid > 0 ? amountPaid : finalTotalAmount,
          changeGiven: change,
          status: "COMPLETED",
          notes: notes || null,
          isManagerOverride: managerOverride,
          managerOverrideNote: managerOverrideNote || null,
          createdById: user.id,
          items: {
            create: preparedItems,
          },
        },
        include: {
          items: true,
          createdBy: { select: { id: true, name: true, username: true } },
        },
      });

      // Update product quantities & log stock movements
      for (const update of stockUpdates) {
        await tx.product.update({
          where: { id: update.product.id },
          data: { quantityOnHand: update.after },
        });

        await tx.stockMovement.create({
          data: {
            productId: update.product.id,
            type: "SALE",
            quantityChange: -update.qtyToDeduct,
            quantityBefore: update.before,
            quantityAfter: update.after,
            unitCost: update.product.costPrice,
            reference: saleNumber,
            reason: `Sale transaction ${saleNumber}`,
            createdById: user.id,
          },
        });
      }

      return { newSale, priceOverridesCount };
    });

    await logAuditEvent({
      action: "SALE_CREATE",
      entityType: "SALE",
      entityId: createdSale.newSale.id,
      userId: user.id,
      details: `Sale ${createdSale.newSale.saleNumber} completed for Rs. ${createdSale.newSale.totalAmount} (${items.length} line items). Paid via ${paymentMethod}. Discount: Rs. ${createdSale.newSale.totalDiscount}. Manager override: ${managerOverride}. Price overrides: ${createdSale.priceOverridesCount}.`,
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      success: true,
      sale: createdSale.newSale,
    });
  } catch (error: any) {
    console.error("Sale creation error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to complete sale transaction" },
      { status: 400 }
    );
  }
}

