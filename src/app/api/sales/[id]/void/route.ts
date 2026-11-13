import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getClientIp } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getPermissions } from "@/types";

const voidSchema = z.object({
  reason: z.string().min(3, "A valid reason for voiding this transaction is required").trim(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canVoidSale) {
    return NextResponse.json(
      { error: "Forbidden: Only an authorized manager or owner can void sales." },
      { status: 403 }
    );
  }

  const { id } = await params;
  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  try {
    const body = await req.json();
    const result = voidSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const { reason } = result.data;

    // Execute atomic void transaction
    const voidedSale = await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUnique({
        where: { id },
        include: { items: true },
      });

      if (!sale) {
        throw new Error("Sale not found");
      }

      if (sale.status === "VOIDED") {
        throw new Error("This sale transaction has already been voided");
      }

      // Restore inventory quantities and record movements
      for (const item of sale.items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
        });

        if (product) {
          const qtyBefore = product.quantityOnHand;
          const qtyAfter = qtyBefore + item.quantity;

          await tx.product.update({
            where: { id: product.id },
            data: { quantityOnHand: qtyAfter },
          });

          await tx.stockMovement.create({
            data: {
              productId: product.id,
              type: "SALE_VOID",
              quantityChange: item.quantity,
              quantityBefore: qtyBefore,
              quantityAfter: qtyAfter,
              unitCost: item.unitCost,
              reference: sale.saleNumber,
              reason: `Sale ${sale.saleNumber} voided: ${reason}`,
              createdById: user.id,
            },
          });
        }
      }

      // Mark sale as VOIDED
      const updated = await tx.sale.update({
        where: { id },
        data: {
          status: "VOIDED",
          voidReason: reason,
          voidedAt: new Date(),
          voidedById: user.id,
        },
        include: { items: true },
      });

      return updated;
    });

    await logAuditEvent({
      action: "SALE_VOID",
      entityType: "SALE",
      entityId: voidedSale.id,
      userId: user.id,
      details: `Voided sale ${voidedSale.saleNumber} (Total: Rs. ${voidedSale.totalAmount}). Restored ${voidedSale.items.length} items to inventory. Reason: ${reason}`,
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({
      success: true,
      sale: voidedSale,
      message: "Sale voided and inventory successfully restored.",
    });
  } catch (error: any) {
    console.error("Void sale error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to void sale" },
      { status: 400 }
    );
  }
}

