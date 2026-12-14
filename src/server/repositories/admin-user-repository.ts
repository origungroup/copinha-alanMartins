import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { hashPassword } from "@/server/auth/password";
import { recordAdminAudit } from "@/server/repositories/audit-repository";

export class EmailTakenError extends Error {
  constructor() {
    super("E-mail já cadastrado.");
    this.name = "EmailTakenError";
  }
}

export function listAdminUsers() {
  return db.adminUser.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, email: true, active: true, lastLoginAt: true, createdAt: true },
  });
}

export type AdminUserListItem = Awaited<ReturnType<typeof listAdminUsers>>[number];

export async function createAdminUser(
  data: { name: string; email: string; password: string },
  actorId: string,
): Promise<void> {
  const passwordHash = await hashPassword(data.password);
  try {
    await db.$transaction(async (tx) => {
      const user = await tx.adminUser.create({
        data: { name: data.name, email: data.email, passwordHash },
        select: { id: true, name: true, email: true },
      });
      await recordAdminAudit(tx, {
        adminUserId: actorId,
        action: "admin_user.create",
        entityType: "AdminUser",
        entityId: user.id,
        after: { name: user.name, email: user.email },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") throw new EmailTakenError();
    throw error;
  }
}

export async function setAdminUserActive(id: string, active: boolean, actorId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    await tx.adminUser.update({ where: { id }, data: { active } });
    await recordAdminAudit(tx, {
      adminUserId: actorId,
      action: active ? "admin_user.activate" : "admin_user.deactivate",
      entityType: "AdminUser",
      entityId: id,
    });
  });
}

export async function resetAdminPassword(id: string, password: string, actorId: string): Promise<void> {
  const passwordHash = await hashPassword(password);
  await db.$transaction(async (tx) => {
    await tx.adminUser.update({ where: { id }, data: { passwordHash } });
    // Nunca registra a senha, só o fato.
    await recordAdminAudit(tx, {
      adminUserId: actorId,
      action: "admin_user.reset_password",
      entityType: "AdminUser",
      entityId: id,
    });
  });
}
