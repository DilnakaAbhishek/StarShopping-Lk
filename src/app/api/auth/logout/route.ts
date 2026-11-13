import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser, getClientIp } from "@/lib/auth";
import { logAuditEvent } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const user = await getSessionUser(req);
  const ip = getClientIp(req);
  const userAgent = req.headers.get("user-agent") || undefined;

  if (user) {
    await logAuditEvent({
      action: "LOGOUT",
      entityType: "USER",
      entityId: user.id,
      userId: user.id,
      details: `User '${user.username}' logged out`,
      ipAddress: ip,
      userAgent,
    });
  }

  await clearSessionCookie();

  return NextResponse.json({ success: true, message: "Logged out successfully" });
}

