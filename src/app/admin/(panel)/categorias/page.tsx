import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/features/common/page-header";
import { BeltManager } from "@/components/features/admin/belt-manager";
import { requireAdmin } from "@/server/auth/require-admin";
import { listAllBelts } from "@/server/repositories/category-admin-repository";

export const metadata: Metadata = { title: "Faixas" };

export default function AdminFaixasPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Faixas" description="Faixas (graduações) usadas em todos os eventos, na ordem de exibição." />
      <Alert className="mb-6">
        <AlertDescription>
          Categorias de idade e faixas de peso são configuradas em cada evento, em{" "}
          <Link href="/admin/eventos" className="underline underline-offset-4">
            Eventos → Categorias e pesos
          </Link>
          .
        </AlertDescription>
      </Alert>
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <Belts />
      </Suspense>
    </div>
  );
}

async function Belts() {
  await requireAdmin();
  return <BeltManager belts={await listAllBelts()} />;
}
