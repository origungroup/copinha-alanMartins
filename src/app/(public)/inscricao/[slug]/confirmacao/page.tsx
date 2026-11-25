import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CircleCheckIcon } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { RegistrationStatusBadge } from "@/components/features/registration/registration-status-badge";
import { formatEventDate } from "@/components/features/registration/event-card";
import { formatCurrencyFromCents, formatDateTime } from "@/lib/format";
import { getAthleteSessionId } from "@/server/auth/athlete-session";
import { findAthleteRegistration, findEventSummaryBySlug } from "@/server/repositories/registration-repository";

export const metadata: Metadata = { title: "Inscrição realizada" };

export default function ConfirmacaoPage({ params }: PageProps<"/inscricao/[slug]/confirmacao">) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <ConfirmacaoContent params={params} />
      </Suspense>
    </div>
  );
}

async function ConfirmacaoContent({ params }: Pick<PageProps<"/inscricao/[slug]/confirmacao">, "params">) {
  const { slug } = await params;
  const event = await findEventSummaryBySlug(slug);
  if (!event) notFound();

  const athleteId = await getAthleteSessionId();
  if (!athleteId) redirect(`/inscricao/${slug}`);

  const registration = await findAthleteRegistration(event.id, athleteId);
  if (!registration) redirect(`/inscricao/${slug}`);

  const payment = registration.payments[0];
  const rows = [
    { label: "Atleta", value: registration.athleteName },
    { label: "Academia / equipe", value: registration.team },
    { label: "Faixa", value: registration.beltName },
    { label: "Categoria", value: registration.ageCategoryName },
    { label: "Peso", value: registration.weightClassName },
    { label: "Absoluto", value: registration.absolute ? "Sim" : "Não" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <CircleCheckIcon className="size-12 text-success" aria-hidden="true" />
        <h1 className="text-2xl font-semibold tracking-tight">Inscrição realizada!</h1>
        <p className="text-muted-foreground">
          {event.name} · {formatEventDate(event.eventDate)} · {event.location}
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>
            Inscrição nº <span className="tabular-nums">{registration.registrationNumber}</span>
          </CardTitle>
          <RegistrationStatusBadge status={registration.status} />
        </CardHeader>
        <CardContent className="space-y-4">
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {rows.map((row) => (
              <div key={row.label}>
                <dt className="text-xs text-muted-foreground">{row.label}</dt>
                <dd className="text-sm font-medium">{row.value}</dd>
              </div>
            ))}
          </dl>

          {payment ? (
            <div className="flex items-center justify-between rounded-lg bg-muted px-4 py-3">
              <span className="text-sm">Valor</span>
              <span className="text-lg font-semibold tabular-nums">{formatCurrencyFromCents(payment.amountCents)}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {registration.status === "PENDING_PAYMENT" ? (
        <Alert>
          <AlertDescription>
            <p>
              Sua inscrição só será <strong>confirmada após o pagamento</strong>
              {payment?.expiresAt ? <> até {formatDateTime(payment.expiresAt)}</> : null}. Os dados para pagamento via
              Pix estarão disponíveis na página de Pagamento.
            </p>
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button asChild size="lg">
          <Link href="/pagamento">Ir para pagamento</Link>
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link href="/meus-dados">Ver minhas inscrições</Link>
        </Button>
      </div>
    </div>
  );
}
