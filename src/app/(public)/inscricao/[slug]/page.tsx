import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { LogOutIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/features/common/page-header";
import { IdentificationForm } from "@/components/features/athlete/identification-form";
import { athleteToFormValues } from "@/components/features/athlete/athlete-form-defaults";
import { formatEventDate } from "@/components/features/registration/event-card";
import { EventRegistrationForm } from "@/components/features/registration/event-registration-form";
import { maskCpf } from "@/lib/cpf";
import { formatCurrencyFromCents, formatDateTime } from "@/lib/format";
import { getAthleteSessionId } from "@/server/auth/athlete-session";
import { signOutAthleteAction } from "@/server/actions/athlete-actions";
import { listActiveBelts } from "@/server/repositories/athlete-repository";
import { findPublicEventBySlug, registrationRepository } from "@/server/repositories/registration-repository";
import {
  getRegistrationAvailability,
  type RegistrationClosedReason,
} from "@/server/services/registration-service";

export const metadata: Metadata = { title: "Inscrição" };

const CLOSED_MESSAGES: Record<RegistrationClosedReason, string> = {
  NOT_PUBLISHED: "Este evento não está aberto para inscrições.",
  DISABLED: "As inscrições para este evento estão temporariamente suspensas.",
  NOT_OPEN_YET: "As inscrições para este evento ainda não foram abertas.",
  CLOSED: "O prazo de inscrição deste evento foi encerrado.",
};

export default function EventRegistrationPage({ params }: PageProps<"/inscricao/[slug]">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<PageSkeleton />}>
        <EventRegistrationContent params={params} />
      </Suspense>
    </div>
  );
}

async function EventRegistrationContent({ params }: Pick<PageProps<"/inscricao/[slug]">, "params">) {
  const { slug } = await params;
  await connection(); // prazo e sessão dependem do momento da requisição
  const now = new Date();
  const event = await findPublicEventBySlug(slug, now);
  if (!event) notFound();

  const header = (
    <PageHeader
      title={event.name}
      description={`${formatEventDate(event.eventDate)} · ${event.location} · Inscrições até ${formatDateTime(event.registrationClosesAt)}`}
    />
  );

  const availability = getRegistrationAvailability(event, now);
  if (!availability.open) {
    return (
      <>
        {header}
        <Alert>
          <AlertTitle>Inscrições indisponíveis</AlertTitle>
          <AlertDescription>
            <p>{CLOSED_MESSAGES[availability.reason]}</p>
            <Link href="/inscricao" className="mt-2 inline-block underline underline-offset-4">
              Ver outras competições
            </Link>
          </AlertDescription>
        </Alert>
      </>
    );
  }

  const athleteId = await getAthleteSessionId();
  const athlete = athleteId ? await registrationRepository.findAthleteForEdit(athleteId) : null;
  const eventPath = `/inscricao/${event.slug}`;

  if (!athlete) {
    return (
      <>
        {header}
        <IdentificationForm
          redirectTo={eventPath}
          registerHref={`/cadastro?next=${encodeURIComponent(eventPath)}`}
          description="Para se inscrever, informe seu CPF e sua data de nascimento."
        />
      </>
    );
  }

  const existing = await registrationRepository.findExistingRegistration(event.id, athlete.id);
  if (existing) {
    return (
      <>
        {header}
        <Alert>
          <AlertTitle>Você já está inscrito neste evento</AlertTitle>
          <AlertDescription>
            <p>Número da inscrição: {existing.registrationNumber}.</p>
            <Link href={`${eventPath}/confirmacao`} className="mt-2 inline-block underline underline-offset-4">
              Ver detalhes da inscrição
            </Link>
          </AlertDescription>
        </Alert>
      </>
    );
  }

  const belts = await listActiveBelts();
  const weightBelongsToEvent = athlete.currentWeightClassEventId === event.id;

  return (
    <>
      {header}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm">
        <span>
          Inscrição de <strong>{athlete.fullName}</strong> · {formatCurrencyFromCents(event.priceCents)}
        </span>
        <form action={signOutAthleteAction}>
          <Button type="submit" variant="ghost" size="sm">
            <LogOutIcon data-icon="inline-start" />
            Não é você? Sair
          </Button>
        </form>
      </div>
      <EventRegistrationForm
        event={{
          slug: event.slug,
          name: event.name,
          priceCents: event.priceCents,
          offersAbsolute: event.offersAbsolute,
          absolutePriceCents: event.absolutePriceCents,
          structure: event.structure,
        }}
        maskedCpf={maskCpf(athlete.cpf)}
        belts={belts}
        defaultValues={{
          ...athleteToFormValues(athlete),
          weightClassId: weightBelongsToEvent && athlete.currentWeightClassId ? athlete.currentWeightClassId : "",
          absolute: false,
        }}
      />
    </>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-96 w-full" />
    </div>
  );
}
