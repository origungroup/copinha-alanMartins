import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/features/common/page-header";
import { AdminAthleteForm } from "@/components/features/admin/admin-athlete-form";
import { athleteToFormValues } from "@/components/features/athlete/athlete-form-defaults";
import { RegistrationStatusBadge } from "@/components/features/registration/registration-status-badge";
import { formatCpf } from "@/lib/cpf";
import { formatDateOnly } from "@/lib/format";
import { requireAdmin } from "@/server/auth/require-admin";
import { getAdminAthlete } from "@/server/repositories/athlete-admin-repository";
import { listActiveBelts } from "@/server/repositories/athlete-repository";

export const metadata: Metadata = { title: "Atleta" };

type Props = PageProps<"/admin/atletas/[id]">;

export default function AdminAtletaPage({ params }: Props) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  await requireAdmin();
  const { id } = await params;
  const [data, belts] = await Promise.all([getAdminAthlete(id), listActiveBelts()]);
  if (!data) notFound();
  const { athlete, registrations } = data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={athlete.fullName}
        description={`CPF ${formatCpf(athlete.cpf)}`}
        actions={
          <Link href="/admin/atletas" className="text-sm underline underline-offset-4">
            Voltar
          </Link>
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Inscrições</CardTitle>
        </CardHeader>
        <CardContent>
          {registrations.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma inscrição.</p>
          ) : (
            <ul className="divide-y">
              {registrations.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  <span>
                    <strong>{r.event.name}</strong> ({formatDateOnly(r.event.eventDate)}) · nº {r.registrationNumber} ·{" "}
                    {r.beltName} · {r.ageCategoryName} · {r.weightClassName}
                  </span>
                  <RegistrationStatusBadge status={r.status} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Cadastro</CardTitle>
        </CardHeader>
        <CardContent>
          <AdminAthleteForm
            athleteId={athlete.id}
            belts={belts}
            defaultValues={{ ...athleteToFormValues(athlete), cpf: formatCpf(athlete.cpf) }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
