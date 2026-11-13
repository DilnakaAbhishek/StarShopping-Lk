import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getClientIp } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getPermissions } from "@/types";

const schema = z.object({
  reason: z.string().min(3, "Reason is required to void expense").trim(),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canRecordExpenses) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  try {
    const body = await req.json();
    const result = schema.safeParse(body);
    if (!result.success) {
      return NextResponse.json({ error: "Reason is required" }, { status: 400 });
    }

    const expense = await prisma.expense.findUnique({ where: { id } });
    if (!expense) return NextResponse.json({ error: "Expense not found" }, { status: 404 });
    if (expense.isVoided) return NextResponse.json({ error: "Already voided" }, { status: 400 });

    const updated = await prisma.expense.update({
      where: { id },
      data: {
        isVoided: true,
        voidReason: result.data.reason,
      },
    });

    await logAuditEvent({
      action: "EXPENSE_VOID",
      entityType: "EXPENSE",
      entityId: id,
      userId: user.id,
      details: `Voided expense ${expense.expenseNumber} of Rs. ${expense.amount}. Reason: ${result.data.reason}`,
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({ success: true, expense: updated });
  } catch (error) {
    console.error("Void expense error:", error);
    return NextResponse.json({ error: "Failed to void expense" }, { status: 500 });
  }
}

