import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getClientIp } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getPermissions } from "@/types";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canManageBackups) {
    return NextResponse.json({ error: "Forbidden: Only the store owner can create database backups" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  try {
    const dump = {
      metadata: {
        timestamp: new Date().toISOString(),
        version: "1.0",
        app: "startshopping POS",
        exportedBy: user.username,
      },
      settings: await prisma.systemSetting.findMany(),
      users: await prisma.user.findMany(),
      categories: await prisma.category.findMany(),
      products: await prisma.product.findMany(),
      stockMovements: await prisma.stockMovement.findMany(),
      sales: await prisma.sale.findMany({ include: { items: true } }),
      expenses: await prisma.expense.findMany(),
      auditLogs: await prisma.auditLog.findMany(),
    };

    await logAuditEvent({
      action: "BACKUP_EXPORT",
      entityType: "SYSTEM",
      userId: user.id,
      details: "Owner exported full database JSON snapshot",
      ipAddress: ip,
      userAgent,
    });

    const nowStr = new Date().toISOString().replace(/[:.]/g, "-");
    const jsonString = JSON.stringify(dump, null, 2);

    return new NextResponse(jsonString, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="tharuwa-backup-${nowStr}.json"`,
      },
    });
  } catch (error) {
    console.error("Backup export error:", error);
    return NextResponse.json({ error: "Failed to create database backup" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canManageBackups) {
    return NextResponse.json({ error: "Forbidden: Only the store owner can restore database backups" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  try {
    const data = await req.json();

    if (!data.metadata || !data.users || !data.products) {
      return NextResponse.json({ error: "Invalid backup file format" }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      // 1. Delete in reverse dependency order
      await tx.saleItem.deleteMany();
      await tx.sale.deleteMany();
      await tx.stockMovement.deleteMany();
      await tx.expense.deleteMany();
      await tx.auditLog.deleteMany();
      await tx.product.deleteMany();
      await tx.category.deleteMany();
      await tx.user.deleteMany();
      await tx.systemSetting.deleteMany();

      // 2. Restore records
      if (data.settings?.length) {
        for (const s of data.settings) await tx.systemSetting.create({ data: s });
      }

      if (data.users?.length) {
        for (const u of data.users) await tx.user.create({ data: u });
      }

      if (data.categories?.length) {
        for (const c of data.categories) await tx.category.create({ data: c });
      }

      if (data.products?.length) {
        for (const p of data.products) await tx.product.create({ data: p });
      }

      if (data.stockMovements?.length) {
        for (const sm of data.stockMovements) await tx.stockMovement.create({ data: sm });
      }

      if (data.sales?.length) {
        for (const s of data.sales) {
          const { items, ...saleData } = s;
          await tx.sale.create({
            data: {
              ...saleData,
              items: { create: items || [] },
            },
          });
        }
      }

      if (data.expenses?.length) {
        for (const exp of data.expenses) await tx.expense.create({ data: exp });
      }

      if (data.auditLogs?.length) {
        for (const log of data.auditLogs) await tx.auditLog.create({ data: log });
      }
    });

    await logAuditEvent({
      action: "BACKUP_RESTORE",
      entityType: "SYSTEM",
      userId: user.id,
      details: `Owner restored database from backup file dated ${data.metadata.timestamp}`,
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({ success: true, message: "Database restored successfully" });
  } catch (error: any) {
    console.error("Backup restore error:", error);
    return NextResponse.json({ error: error.message || "Failed to restore database" }, { status: 500 });
  }
}

