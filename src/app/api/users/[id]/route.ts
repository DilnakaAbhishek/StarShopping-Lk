import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser, hashPassword, getClientIp } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getPermissions } from "@/types";

const updateUserSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  role: z.enum(["OWNER", "MANAGER", "STAFF"]).optional(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(6).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  const perms = getPermissions(user.role);
  if (!perms.canManageUsers && user.id !== id) {
    return NextResponse.json({ error: "Forbidden: You can only update your own profile" }, { status: 403 });
  }

  try {
    const targetUser = await prisma.user.findUnique({ where: { id } });
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const body = await req.json();
    const result = updateUserSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const { name, role, isActive, newPassword } = result.data;

    // Non-managers/non-owners can only update their own display name
    if (!perms.canManageUsers) {
      if (role !== undefined || isActive !== undefined || newPassword !== undefined) {
        return NextResponse.json({ error: "Forbidden: You can only update your display name" }, { status: 403 });
      }
    }

    // Safety: Prevent owner from deactivating or demoting themselves
    if (user.id === targetUser.id) {
      if (isActive === false) {
        return NextResponse.json({ error: "Cannot disable your own active owner account" }, { status: 400 });
      }
      if (role && role !== "OWNER") {
        return NextResponse.json({ error: "Cannot demote your own account from OWNER" }, { status: 400 });
      }
    }

    const updateData: any = {};
    const auditDetails: string[] = [];

    if (name !== undefined) {
      updateData.name = name;
      auditDetails.push(`name changed to '${name}'`);
    }

    if (role !== undefined && role !== targetUser.role) {
      updateData.role = role;
      auditDetails.push(`role changed from '${targetUser.role}' to '${role}'`);
    }

    if (isActive !== undefined && isActive !== targetUser.isActive) {
      updateData.isActive = isActive;
      auditDetails.push(`status changed to ${isActive ? "ACTIVE" : "DISABLED"}`);
    }

    if (newPassword) {
      updateData.passwordHash = await hashPassword(newPassword);
      auditDetails.push("password reset by owner");
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        username: true,
        name: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
      },
    });

    await logAuditEvent({
      action: isActive === false ? "USER_DISABLE" : "USER_UPDATE",
      entityType: "USER",
      entityId: targetUser.id,
      userId: user.id,
      details: `Owner updated user '${targetUser.username}': ${auditDetails.join(", ")}`,
      ipAddress: ip,
      userAgent,
    });

    return NextResponse.json({ success: true, user: updatedUser });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}

