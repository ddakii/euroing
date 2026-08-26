import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

export async function writeAudit(input: {
  companyId: string;
  userId?: string | null;
  action: string;
  entity: string;
  entityId: string;
  metadata?: Record<string, unknown>;
  ip?: string | null;
}) {
  await db.auditLog.create({
    data: {
      companyId: input.companyId,
      userId: input.userId ?? null,
      action: input.action,
      entity: input.entity,
      entityId: input.entityId,
      metadata: input.metadata as Prisma.InputJsonValue | undefined,
      ip: input.ip ?? null,
    },
  });
}
