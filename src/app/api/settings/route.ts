import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getClientIp } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getPermissions } from "@/types";

const settingsSchema = z.object({
  businessName: z.string().min(1).trim(),
  currency: z.string().min(1).trim(),
  timezone: z.string().min(1).trim(),
  allowNegativeStock: z.boolean(),
  lowStockDefault: z.number().min(0),
  receiptFooter: z.string().trim().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    let settings = await prisma.systemSetting.findUnique({
      where: { id: "default" },
    });

    if (!settings) {
      settings = await prisma.systemSetting.create({
        data: {
          id: "default",
          businessName: "Tharuwa Retail Store",
          currency: "Rs.",
          timezone: "Asia/Colombo",
        },
      });
    }

    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Get settings error:", error);
    return NextResponse.json({ error: "Failed to fetch settings" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canManageSettings) {
    return NextResponse.json({ error: "Forbidden: Only the store owner can edit system settings" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  try {
    const body = await req.json();
    const result = settingsSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const updated = await prisma.systemSetting.upsert({
      where: { id: "default" },
      update: result.data,
      create: { id: "default", ...result.data },
    });

    await logAuditEvent({
      action: "SETTINGS_UPDATE",
      entityType: "SYSTEM",
      entityId: "default",
      userId: user.id,
      details: `Owner updated store settings: Name: '${updated.businessName}', Currency: '${updated.currency}', Timezone: '${updated.timezone}', AllowNegativeStock: ${updated.allowNegativeStock}`,
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({ success: true, settings: updated });
  } catch (error) {
    console.error("Update settings error:", error);
    return NextResponse.json({ error: "Failed to update settings" }, { status: 500 });
  }
}

