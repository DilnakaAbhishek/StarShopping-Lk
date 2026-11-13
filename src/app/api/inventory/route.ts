import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getClientIp } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getPermissions } from "@/types";

const productCreateSchema = z.object({
  name: z.string().min(1, "Product name is required").trim(),
  sku: z.string().trim().optional().nullable(),
  barcode: z.string().trim().optional().nullable(),
  categoryId: z.string().trim().optional().nullable(),
  quantityOnHand: z.number().min(0, "Quantity cannot be negative").default(0),
  costPrice: z.number().min(0, "Cost price cannot be negative").default(0),
  sellingPrice: z.number().min(0, "Selling price cannot be negative"),
  lowStockThreshold: z.number().min(0).default(5),
  supplier: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const search = searchParams.get("search")?.trim().toLowerCase();
  const categoryId = searchParams.get("categoryId");
  const filter = searchParams.get("filter"); // "all" | "low_stock" | "out_of_stock" | "archived"
  const includeArchived = searchParams.get("includeArchived") === "true";

  try {
    const whereClause: any = {};

    if (!includeArchived && filter !== "archived") {
      whereClause.isArchived = false;
    } else if (filter === "archived") {
      whereClause.isArchived = true;
    }

    if (categoryId && categoryId !== "ALL") {
      whereClause.categoryId = categoryId;
    }

    if (search) {
      whereClause.OR = [
        { name: { contains: search } },
        { sku: { contains: search } },
        { barcode: { contains: search } },
      ];
    }

    let products = await prisma.product.findMany({
      where: whereClause,
      include: {
        category: {
          select: { id: true, name: true },
        },
      },
      orderBy: [{ name: "asc" }],
    });

    // Handle filter for stock levels
    if (filter === "low_stock") {
      products = products.filter(
        (p) => p.quantityOnHand > 0 && p.quantityOnHand <= p.lowStockThreshold
      );
    } else if (filter === "out_of_stock") {
      products = products.filter((p) => p.quantityOnHand <= 0);
    }

    // Role-based data sanitization: STAFF cannot see wholesale cost price
    const perms = getPermissions(user.role);
    const sanitizedProducts = products.map((p) => {
      const isLowStock = p.quantityOnHand <= p.lowStockThreshold && p.quantityOnHand > 0;
      const isOutOfStock = p.quantityOnHand <= 0;

      return {
        id: p.id,
        name: p.name,
        sku: p.sku,
        barcode: p.barcode,
        categoryId: p.categoryId,
        category: p.category,
        quantityOnHand: p.quantityOnHand,
        sellingPrice: p.sellingPrice,
        lowStockThreshold: p.lowStockThreshold,
        supplier: perms.canViewCostPrice ? p.supplier : null,
        notes: p.notes,
        isArchived: p.isArchived,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        isLowStock,
        isOutOfStock,
        // Only OWNER & MANAGER see wholesale cost price
        costPrice: perms.canViewCostPrice ? p.costPrice : undefined,
      };
    });

    return NextResponse.json({
      products: sanitizedProducts,
      totalCount: sanitizedProducts.length,
    });
  } catch (error) {
    console.error("Fetch products error:", error);
    return NextResponse.json(
      { error: "Failed to fetch inventory" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const perms = getPermissions(user.role);
  if (!perms.canManageInventory) {
    return NextResponse.json(
      { error: "Forbidden: You do not have permission to add new products" },
      { status: 403 }
    );
  }

  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  try {
    const body = await req.json();
    const result = productCreateSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const data = result.data;

    // Check for SKU / barcode conflicts if provided
    if (data.sku) {
      const existingSku = await prisma.product.findUnique({
        where: { sku: data.sku },
      });
      if (existingSku) {
        return NextResponse.json(
          { error: `SKU '${data.sku}' is already assigned to '${existingSku.name}'` },
          { status: 400 }
        );
      }
    }

    if (data.barcode) {
      const existingBarcode = await prisma.product.findUnique({
        where: { barcode: data.barcode },
      });
      if (existingBarcode) {
        return NextResponse.json(
          { error: `Barcode '${data.barcode}' is already assigned to '${existingBarcode.name}'` },
          { status: 400 }
        );
      }
    }

    // Ensure categoryId has a valid fallback
    let finalCategoryId = data.categoryId;
    if (!finalCategoryId) {
      let defaultCat = await prisma.category.findFirst({ where: { name: "General" } });
      if (!defaultCat) {
        defaultCat = await prisma.category.create({ data: { name: "General" } });
      }
      finalCategoryId = defaultCat.id;
    }

    // Atomic transaction: create product + initial stock movement
    const product = await prisma.$transaction(async (tx) => {
      const newProduct = await tx.product.create({
        data: {
          name: data.name,
          sku: data.sku || null,
          barcode: data.barcode || null,
          categoryId: finalCategoryId,
          quantityOnHand: data.quantityOnHand,
          costPrice: data.costPrice,
          sellingPrice: data.sellingPrice,
          lowStockThreshold: data.lowStockThreshold,
          supplier: data.supplier || null,
          notes: data.notes || null,
          isArchived: false,
        },
        include: {
          category: true,
        },
      });

      if (data.quantityOnHand > 0) {
        await tx.stockMovement.create({
          data: {
            productId: newProduct.id,
            type: "INITIAL",
            quantityChange: data.quantityOnHand,
            quantityBefore: 0,
            quantityAfter: data.quantityOnHand,
            unitCost: data.costPrice,
            reference: "INIT-MANUAL",
            reason: "Initial stock quantity when adding new product",
            createdById: user.id,
          },
        });
      }

      return newProduct;
    });

    await logAuditEvent({
      action: "PRODUCT_CREATE",
      entityType: "PRODUCT",
      entityId: product.id,
      userId: user.id,
      details: `Created product '${product.name}' with initial stock ${product.quantityOnHand} @ cost Rs. ${product.costPrice}, sell Rs. ${product.sellingPrice}`,
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({ success: true, product });
  } catch (error) {
    console.error("Create product error:", error);
    return NextResponse.json(
      { error: "Failed to create product" },
      { status: 500 }
    );
  }
}

