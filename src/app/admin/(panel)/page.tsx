import { Suspense } from "react";
import type { Metadata } from "next";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/features/common/page-header";
import { requireAdmin } from "@/server/auth/require-admin";
import { getDashboardSummary } from "@/server/services/dashboard";

export const metadata: Metadata = { title: "Dashboard" };

export default function AdminDashboardPage() {
  return (
    <>
      <PageHeader title="Dashboard" description="Visão geral das competições e inscrições." />
      <Suspense fallback={<StatsSkeleton />}>
        <DashboardStats />
      </Suspense>
    </>
  );
}

async function DashboardStats() {
  await requireAdmin();
  const summary = await getDashboardSummary();

  const stats = [
    { label: "Eventos ativos", value: summary.activeEvents },
    { label: "Inscrições", value: summary.totalRegistrations },
    { label: "Pagas", value: summary.confirmedRegistrations },
    { label: "Pendentes", value: summary.pendingRegistrations },
    { label: "Atletas cadastrados", value: summary.totalAthletes },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
      {stats.map((stat) => (
        <Card key={stat.label}>
          <CardHeader>
            <CardDescription>{stat.label}</CardDescription>
            <CardTitle className="text-3xl tabular-nums">{stat.value}</CardTitle>
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5" aria-busy="true" aria-label="Carregando">
      {Array.from({ length: 5 }, (_, i) => (
        <Skeleton key={i} className="h-24 rounded-xl" />
      ))}
    </div>
  );
}
