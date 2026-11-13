import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { getPermissions } from "@/types";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);

  if (!user) {
    return NextResponse.json({ authenticated: false, user: null }, { status: 401 });
  }

  // Fetch store settings as well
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

  return NextResponse.json({
    authenticated: true,
    user,
    permissions: getPermissions(user.role),
    settings: {
      businessName: settings.businessName,
      currency: settings.currency,
      timezone: settings.timezone,
      allowNegativeStock: settings.allowNegativeStock,
      receiptFooter: settings.receiptFooter,
    },
  });
}

