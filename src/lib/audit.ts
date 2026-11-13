import { prisma } from "./prisma";

export interface LogAuditParams {
  action: string;
  entityType: "USER" | "PRODUCT" | "STOCK" | "SALE" | "EXPENSE" | "SYSTEM";
  entityId?: string | null;
  details: string | Record<string, unknown>;
  userId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function logAuditEvent({
  action,
  entityType,
  entityId,
  details,
  userId,
  ipAddress,
  userAgent,
}: LogAuditParams) {
  try {
    const detailString =
      typeof details === "string" ? details : JSON.stringify(details);

    return await prisma.auditLog.create({
      data: {
        action,
        entityType,
        entityId: entityId || null,
        details: detailString,
        userId: userId || null,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
      },
    });
  } catch (error) {
    console.error("Failed to write audit log:", error);
    // Never crash the primary action if an audit write fails, but report it
    return null;
  }
}

