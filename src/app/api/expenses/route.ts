import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, getClientIp } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getPermissions } from "@/types";

const expenseSchema = z.object({
  amount: z.number().positive("Amount must be greater than zero"),
  date: z.string().optional(),
  category: z.enum([
    "RENT",
    "UTILITIES",
    "SALARIES_WAGES",
    "SUPPLIES",
    "INVENTORY_PURCHASE",
    "TRANSPORT",
    "MAINTENANCE",
    "TAXES_FEES",
    "MISCELLANEOUS",
    "CASH_DRAW",
  ]),
  type: z.enum(["EXPENSE", "CASH_OUTFLOW", "CASH_INFLOW"]).default("EXPENSE"),
  paymentMethod: z.enum(["CASH", "CARD", "BANK_TRANSFER", "OTHER"]).default("CASH"),
  receiptRef: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canViewFinancials) {
    return NextResponse.json({ error: "Forbidden: Not authorized to view expenses" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const type = searchParams.get("type");
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const limit = parseInt(searchParams.get("limit") || "100", 10);

  try {
    const where: any = { isVoided: false };
    if (category && category !== "ALL") where.category = category;
    if (type && type !== "ALL") where.type = type;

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
      include: {
        createdBy: { select: { id: true, name: true, username: true } },
      },
      orderBy: { date: "desc" },
      take: limit,
    });

    const totalAmount = expenses.reduce((sum, e) => sum + e.amount, 0);

    return NextResponse.json({ expenses, totalAmount });
  } catch (error) {
    console.error("Fetch expenses error:", error);
    return NextResponse.json({ error: "Failed to fetch expenses" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canRecordExpenses) {
    return NextResponse.json({ error: "Forbidden: Not permitted to record expenses" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  try {
    const body = await req.json();
    const result = expenseSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const { amount, date, category, type, paymentMethod, receiptRef, notes } = result.data;

    const expenseDate = date ? new Date(date) : new Date();

    // Generate unique expense number
    const today = new Date();
    const datePrefix = today.toISOString().slice(0, 10).replace(/-/g, "");
    const countToday = await prisma.expense.count({
      where: {
        createdAt: {
          gte: new Date(today.getFullYear(), today.getMonth(), today.getDate()),
        },
      },
    });
    let candidate = `EXP-${datePrefix}-${String(countToday + 1).padStart(4, "0")}`;
    let suffix = 1;
    while (await prisma.expense.findUnique({ where: { expenseNumber: candidate } })) {
      candidate = `EXP-${datePrefix}-${String(countToday + 1 + suffix).padStart(4, "0")}`;
      suffix++;
    }
    const expenseNumber = candidate;

    const expense = await prisma.expense.create({
      data: {
        expenseNumber,
        amount,
        date: expenseDate,
        category,
        type,
        paymentMethod,
        receiptRef: receiptRef || null,
        notes: notes || null,
        createdById: user.id,
      },
      include: {
        createdBy: { select: { id: true, name: true, username: true } },
      },
    });

    await logAuditEvent({
      action: "EXPENSE_CREATE",
      entityType: "EXPENSE",
      entityId: expense.id,
      userId: user.id,
      details: `Recorded ${type} '${expense.expenseNumber}' of Rs. ${expense.amount} under ${category} via ${paymentMethod}. Note: ${notes || "None"}`,
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({ success: true, expense });
  } catch (error) {
    console.error("Create expense error:", error);
    return NextResponse.json({ error: "Failed to record expense" }, { status: 500 });
  }
}

