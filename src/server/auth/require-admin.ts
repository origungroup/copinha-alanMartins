import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/server/db";

export interface CurrentAdmin {
  id: string;
  name: string;
  email: string;
}

/** Retorna o admin autenticado e ativo, ou `null`. Revalida no banco a cada chamada. */
export async function getCurrentAdmin(): Promise<CurrentAdmin | null> {
  const session = await auth();
  const adminId = session?.user?.id;
  if (!adminId) return null;

  const admin = await db.adminUser.findUnique({
    where: { id: adminId },
    select: { id: true, name: true, email: true, active: true },
  });
  if (!admin || !admin.active) return null;

  return { id: admin.id, name: admin.name, email: admin.email };
}

/**
 * Autorização no servidor para páginas e Server Actions administrativas.
 * Redireciona para o login quando não há admin ativo na sessão.
 */
export async function requireAdmin(): Promise<CurrentAdmin> {
  const admin = await getCurrentAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}
