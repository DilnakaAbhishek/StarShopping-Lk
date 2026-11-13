import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  checkLoginRateLimit,
  recordLoginAttempt,
  verifyPassword,
  setSessionCookie,
  getClientIp,
} from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";
import { getPermissions } from "@/types";

const loginSchema = z.object({
  username: z.string().min(1, "Username is required").trim().toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  try {
    const body = await req.json();
    const result = loginSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const { username, password } = result.data;
    const rateLimitKey = `${ip}:${username}`;
    const rateCheck = checkLoginRateLimit(rateLimitKey);

    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: `Too many failed attempts. Please wait ${rateCheck.waitSeconds} seconds before trying again.`,
        },
        { status: 429 }
      );
    }

    // Lookup user
    const user = await prisma.user.findUnique({
      where: { username },
    });

    if (!user) {
      recordLoginAttempt(rateLimitKey, false);
      await logAuditEvent({
        action: "LOGIN_FAILED",
        entityType: "USER",
        details: `Failed login attempt for nonexistent user: '${username}'`,
        ipAddress: ip,
        userAgent,
      });
      return NextResponse.json(
        { error: "Invalid username or password" },
        { status: 401 }
      );
    }

    if (!user.isActive) {
      recordLoginAttempt(rateLimitKey, false);
      await logAuditEvent({
        action: "LOGIN_FAILED",
        entityType: "USER",
        entityId: user.id,
        userId: user.id,
        details: `Login blocked: account '${username}' is disabled by administrator`,
        ipAddress: ip,
        userAgent,
      });
      return NextResponse.json(
        { error: "This account has been disabled. Please contact the store owner." },
        { status: 403 }
      );
    }

    const isMatch = await verifyPassword(password, user.passwordHash);
    if (!isMatch) {
      recordLoginAttempt(rateLimitKey, false);
      await logAuditEvent({
        action: "LOGIN_FAILED",
        entityType: "USER",
        entityId: user.id,
        userId: user.id,
        details: `Failed login attempt: incorrect password for user '${username}'`,
        ipAddress: ip,
        userAgent,
      });
      return NextResponse.json(
        { error: "Invalid username or password" },
        { status: 401 }
      );
    }

    // Reset rate limit on success
    recordLoginAttempt(rateLimitKey, true);

    // Update lastLoginAt
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    // Set HTTP-only secure cookie
    await setSessionCookie({
      id: user.id,
      username: user.username,
      role: user.role,
    });

    // Audit log
    await logAuditEvent({
      action: "LOGIN_SUCCESS",
      entityType: "USER",
      entityId: user.id,
      userId: user.id,
      details: `User '${user.username}' (${user.role}) logged in successfully`,
      ipAddress: ip,
      userAgent,
    });

    const safeUser = {
      id: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
    };

    return NextResponse.json({
      success: true,
      user: safeUser,
      permissions: getPermissions(user.role as any),
    });
  } catch (error) {
    console.error("Login route error:", error);
    return NextResponse.json(
      { error: "An unexpected server error occurred during login." },
      { status: 500 }
    );
  }
}

