import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getClientIp } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getPermissions } from "@/types";

const updateSchema = z.object({
  name: z.string().min(1).trim().optional(),
  sku: z.string().trim().optional().nullable(),
  barcode: z.string().trim().optional().nullable(),
  categoryId: z.string().trim().optional().nullable(),
  costPrice: z.number().min(0).optional(),
  sellingPrice: z.number().min(0).optional(),
  lowStockThreshold: z.number().min(0).optional(),
  supplier: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  isArchived: z.boolean().optional(),
});

const stockAdjustmentSchema = z.object({
  type: z.enum([
    "RESTOCK",
    "ADJUSTMENT_DAMAGE",
    "ADJUSTMENT_CORRECTION",
    "ADJUSTMENT_EXPIRED",
    "RETURN",
  ]),
  quantityChange: z.number().refine((val) => val !== 0, "Quantity change cannot be zero"),
  unitCost: z.number().min(0).optional(),
  reason: z.string().min(3, "A clear reason or explanation is required for stock adjustments").trim(),
  reference: z.string().trim().optional().nullable(),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      category: true,
      stockMovements: {
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { createdBy: { select: { name: true, username: true } } },
      },
    },
  });

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const perms = getPermissions(user.role);
  return NextResponse.json({
    product: {
      ...product,
      costPrice: perms.canViewCostPrice ? product.costPrice : undefined,
      supplier: perms.canViewCostPrice ? product.supplier : null,
      stockMovements: perms.canManageInventory ? product.stockMovements : [],
    },
  });
}

// Update product metadata
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canManageInventory) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  try {
    const body = await req.json();
    const result = updateSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const data = result.data;

    // Check SKU conflicts
    if (data.sku && data.sku !== existing.sku) {
      const conflict = await prisma.product.findUnique({ where: { sku: data.sku } });
      if (conflict && conflict.id !== id) {
        return NextResponse.json({ error: `SKU '${data.sku}' already in use` }, { status: 400 });
      }
    }

    // Check Barcode conflicts
    if (data.barcode && data.barcode !== existing.barcode) {
      const conflict = await prisma.product.findUnique({ where: { barcode: data.barcode } });
      if (conflict && conflict.id !== id) {
        return NextResponse.json({ error: `Barcode '${data.barcode}' already in use` }, { status: 400 });
      }
    }

    const updated = await prisma.product.update({
      where: { id },
      data: {
        ...(data.name !== undefined && { name: data.name }),
        ...(data.sku !== undefined && { sku: data.sku }),
        ...(data.barcode !== undefined && { barcode: data.barcode }),
        ...(Boolean(data.categoryId) && { categoryId: data.categoryId as string }),
        ...(data.costPrice !== undefined && { costPrice: data.costPrice }),
        ...(data.sellingPrice !== undefined && { sellingPrice: data.sellingPrice }),
        ...(data.lowStockThreshold !== undefined && { lowStockThreshold: data.lowStockThreshold }),
        ...(data.supplier !== undefined && { supplier: data.supplier }),
        ...(data.notes !== undefined && { notes: data.notes }),
        ...(data.isArchived !== undefined && { isArchived: data.isArchived }),
      },
      include: { category: true },
    });

    await logAuditEvent({
      action: "PRODUCT_UPDATE",
      entityType: "PRODUCT",
      entityId: updated.id,
      userId: user.id,
      details: `Updated details for '${updated.name}' (Price: Rs. ${updated.sellingPrice}, Cost: Rs. ${updated.costPrice}, Threshold: ${updated.lowStockThreshold}, Archived: ${updated.isArchived})`,
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({ success: true, product: updated });
  } catch (error) {
    console.error("Update product error:", error);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

// Adjust stock / Restock with mandatory audit trail
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canManageInventory) {
    return NextResponse.json({ error: "Forbidden: Stock adjustments require manager authorization" }, { status: 403 });
  }

  const { id } = await params;
  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  try {
    const body = await req.json();
    const result = stockAdjustmentSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const { type, quantityChange, unitCost, reason, reference } = result.data;

    // Transaction to update product quantity and record movement
    const updateResult = await prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({
        where: { id },
      });

      if (!product) {
        throw new Error("Product not found");
      }

      const qtyBefore = product.quantityOnHand;
      const qtyAfter = qtyBefore + quantityChange;

      if (qtyAfter < 0) {
        throw new Error(`Insufficient stock. Current stock is ${qtyBefore}. Cannot reduce by ${Math.abs(quantityChange)}.`);
      }

      // Update product stock and optionally unit cost if it's a restock with new purchase cost
      const updatedProduct = await tx.product.update({
        where: { id },
        data: {
          quantityOnHand: qtyAfter,
          ...(type === "RESTOCK" && unitCost !== undefined && unitCost > 0
            ? { costPrice: unitCost }
            : {}),
        },
      });

      // Record immutable StockMovement
      const movement = await tx.stockMovement.create({
        data: {
          productId: id,
          type,
          quantityChange,
          quantityBefore: qtyBefore,
          quantityAfter: qtyAfter,
          unitCost: unitCost !== undefined ? unitCost : product.costPrice,
          reference: reference || null,
          reason,
          createdById: user.id,
        },
      });

      return { updatedProduct, movement };
    });

    await logAuditEvent({
      action: type === "RESTOCK" ? "STOCK_RESTOCK" : "STOCK_ADJUSTMENT",
      entityType: "STOCK",
      entityId: updateResult.updatedProduct.id,
      userId: user.id,
      details: `${type}: ${quantityChange > 0 ? "+" : ""}${quantityChange} units for '${updateResult.updatedProduct.name}' (${updateResult.movement.quantityBefore} -> ${updateResult.movement.quantityAfter}). Reason: ${reason}. Ref: ${reference || "None"}`,
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      success: true,
      product: updateResult.updatedProduct,
      movement: updateResult.movement,
    });
  } catch (error: any) {
    console.error("Stock adjustment error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to adjust stock" },
      { status: 400 }
    );
  }
}

