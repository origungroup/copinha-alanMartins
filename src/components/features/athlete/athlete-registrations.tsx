import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/features/common/empty-state";
import { RegistrationStatusBadge } from "@/components/features/registration/registration-status-badge";
import { formatDateOnly } from "@/lib/format";
import type { AthleteProfile } from "@/server/repositories/athlete-repository";

/** Inscrições do atleta, exibidas a partir do snapshot gravado na inscrição. */
export function AthleteRegistrations({ registrations }: { registrations: AthleteProfile["registrations"] }) {
  if (registrations.length === 0) {
    return (
      <EmptyState
        title="Nenhuma inscrição ainda"
        description="Quando você se inscrever em uma competição, ela aparecerá aqui."
        action={
          <Link href="/inscricao" className="text-sm font-medium underline underline-offset-4">
            Ver competições abertas
          </Link>
        }
      />
    );
  }

  return (
    <ul className="grid gap-4 md:grid-cols-2">
      {registrations.map((registration) => (
        <li key={registration.id}>
          <Card className="h-full">
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div className="space-y-1">
                <CardTitle>{registration.event.name}</CardTitle>
                <p className="text-sm text-muted-foreground">
                  {formatDateOnly(registration.event.eventDate)} · {registration.event.location}
                </p>
              </div>
              <RegistrationStatusBadge status={registration.status} />
            </CardHeader>
            <CardContent>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <dt className="text-muted-foreground">Número</dt>
                <dd className="font-medium tabular-nums">{registration.registrationNumber}</dd>
                <dt className="text-muted-foreground">Faixa</dt>
                <dd>{registration.beltName}</dd>
                <dt className="text-muted-foreground">Categoria</dt>
                <dd>{registration.ageCategoryName}</dd>
                <dt className="text-muted-foreground">Peso</dt>
                <dd>{registration.weightClassName}</dd>
                <dt className="text-muted-foreground">Absoluto</dt>
                <dd>{registration.absolute ? "Sim" : "Não"}</dd>
              </dl>
            </CardContent>
          </Card>
        </li>
      ))}
    </ul>
  );
}
