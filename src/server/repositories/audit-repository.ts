import "server-only";
import type { Prisma } from "@prisma/client";
import type { db } from "@/server/db";

type Client = Prisma.TransactionClient | typeof db;

export interface AdminAuditEntry {
  adminUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  before?: Prisma.InputJsonValue | null;
  after?: Prisma.InputJsonValue | null;
}

/** Registra uma ação administrativa (quem, o quê, quando, antes/depois). */
export async function recordAdminAudit(client: Client, entry: AdminAuditEntry): Promise<void> {
  await client.auditLog.create({
    data: {
      actorType: "ADMIN",
      adminUserId: entry.adminUserId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      before: entry.before ?? undefined,
      after: entry.after ?? undefined,
    },
  });
}

/** Converte valores (Date, Decimal…) em JSON simples para a auditoria. */
export function toAuditJson(value: object): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
