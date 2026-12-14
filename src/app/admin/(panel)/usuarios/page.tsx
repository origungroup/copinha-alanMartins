import { Suspense } from "react";
import type { Metadata } from "next";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/features/common/page-header";
import { AdminUserManager } from "@/components/features/admin/admin-user-manager";
import { requireAdmin } from "@/server/auth/require-admin";
import { listAdminUsers } from "@/server/repositories/admin-user-repository";

export const metadata: Metadata = { title: "Usuários" };

export default function AdminUsuariosPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Usuários administradores" description="Quem tem acesso ao painel." />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <Users />
      </Suspense>
    </div>
  );
}

async function Users() {
  const admin = await requireAdmin();
  return <AdminUserManager users={await listAdminUsers()} currentUserId={admin.id} />;
}
