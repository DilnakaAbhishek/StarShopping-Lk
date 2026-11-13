import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hashPassword, getClientIp } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getPermissions } from "@/types";

const createUserSchema = z.object({
  username: z.string().min(3).max(30).trim().toLowerCase(),
  name: z.string().min(2).max(100).trim(),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["OWNER", "MANAGER", "STAFF"]),
});

export async function GET(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canManageUsers) {
    return NextResponse.json({ error: "Forbidden: Only the store owner can manage user accounts" }, { status: 403 });
  }

  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        _count: {
          select: { sales: true, stockMovements: true, expenses: true },
        },
      },
      orderBy: { createdAt: "asc" },
    });

    return NextResponse.json({ users });
  } catch (error) {
    console.error("List users error:", error);
    return NextResponse.json({ error: "Failed to list users" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const perms = getPermissions(user.role);
  if (!perms.canManageUsers) {
    return NextResponse.json({ error: "Forbidden: Only the store owner can create users" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  try {
    const body = await req.json();
    const result = createUserSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const { username, name, password, role } = result.data;

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
      return NextResponse.json({ error: `Username '${username}' is already taken.` }, { status: 400 });
    }

    const passwordHash = await hashPassword(password);
    const newUser = await prisma.user.create({
      data: {
        username,
        name,
        passwordHash,
        role,
        isActive: true,
      },
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await logAuditEvent({
      action: "USER_CREATE",
      entityType: "USER",
      entityId: newUser.id,
      userId: user.id,
      details: `Owner created user '${newUser.username}' (${newUser.name}) with role '${newUser.role}'`,
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({ success: true, user: newUser });
  } catch (error) {
    console.error("Create user error:", error);
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 });
  }
}

