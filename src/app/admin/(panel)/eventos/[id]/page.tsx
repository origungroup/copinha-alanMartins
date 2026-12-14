import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLinkIcon, LayersIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/features/common/page-header";
import { ActionButton } from "@/components/features/admin/action-button";
import { EventForm } from "@/components/features/admin/event-form";
import { EventStatusBadge } from "@/components/features/admin/event-status-badge";
import { NoticeUpload } from "@/components/features/admin/notice-upload";
import { dateToLocalInput } from "@/lib/datetime";
import { formatCentsForInput } from "@/lib/money";
import { requireAdmin } from "@/server/auth/require-admin";
import { eventStatusAction } from "@/server/actions/admin/event-actions";
import { getAdminEvent, type AdminEvent } from "@/server/repositories/event-admin-repository";
import {
  getAvailableEventActions,
  getPublishBlockers,
  type EventAdminAction,
} from "@/server/services/event-admin-service";

export const metadata: Metadata = { title: "Evento" };

type Props = PageProps<"/admin/eventos/[id]">;

export default function AdminEventPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <EventContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const ACTION_UI: Record<
  EventAdminAction,
  {
    label: string;
    success: string;
    variant?: "default" | "outline" | "destructive";
    confirm?: { title: string; description: string; confirmLabel?: string };
  }
> = {
  publish: {
    label: "Publicar",
    success: "Evento publicado e inscrições abertas.",
    variant: "default",
    confirm: {
      title: "Publicar evento?",
      description: "O evento aparecerá no site e as inscrições serão abertas dentro do período configurado.",
      confirmLabel: "Publicar",
    },
  },
  unpublish: { label: "Despublicar", success: "Evento voltou a ser rascunho." },
  enableRegistrations: { label: "Habilitar inscrições", success: "Inscrições habilitadas." },
  disableRegistrations: {
    label: "Desabilitar inscrições",
    success: "Inscrições desabilitadas.",
    confirm: {
      title: "Desabilitar inscrições?",
      description: "Ninguém poderá se inscrever até você habilitar novamente. Inscrições feitas continuam valendo.",
      confirmLabel: "Desabilitar",
    },
  },
  finish: {
    label: "Finalizar evento",
    success: "Evento finalizado.",
    confirm: {
      title: "Finalizar evento?",
      description: "As inscrições serão encerradas definitivamente. Use após a realização do evento.",
      confirmLabel: "Finalizar",
    },
  },
  inactivate: {
    label: "Inativar",
    success: "Evento inativado.",
    confirm: {
      title: "Inativar evento?",
      description: "O evento deixará de aparecer no site (inclusive na checagem).",
      confirmLabel: "Inativar",
    },
  },
  reactivate: { label: "Reativar", success: "Evento reativado (finalizado)." },
  delete: {
    label: "Excluir rascunho",
    success: "Evento excluído.",
    variant: "destructive",
    confirm: {
      title: "Excluir evento?",
      description: "O rascunho e suas categorias serão apagados. Esta ação não pode ser desfeita.",
      confirmLabel: "Excluir",
    },
  },
};

function toFormValues(event: AdminEvent) {
  return {
    name: event.name,
    slug: event.slug,
    location: event.location,
    eventDate: dateToLocalInput(event.eventDate),
    registrationOpensAt: dateToLocalInput(event.registrationOpensAt),
    registrationClosesAt: dateToLocalInput(event.registrationClosesAt),
    price: formatCentsForInput(event.priceCents),
    offersAbsolute: event.offersAbsolute,
    absolutePrice: event.absolutePriceCents === null ? "" : formatCentsForInput(event.absolutePriceCents),
    pixKey: event.pixKey ?? "",
    pixMerchantName: event.pixMerchantName ?? "",
    pixMerchantCity: event.pixMerchantCity ?? "",
  };
}

async function EventContent({ params, searchParams }: Props) {
  await requireAdmin();
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const event = await getAdminEvent(id);
  if (!event) notFound();

  const actions = getAvailableEventActions({
    status: event.status,
    registrationsEnabled: event.registrationsEnabled,
    registrationCount: event._count.registrations,
  });
  const blockers =
    event.status === "DRAFT"
      ? getPublishBlockers({
          ...event,
          ageCategoryCount: event._count.ageCategories,
          weightClassCount: event._count.weightClasses,
        })
      : [];
  const isPublic = event.status !== "DRAFT" && event.status !== "INACTIVE";

  return (
    <div className="space-y-6">
      <PageHeader
        title={event.name}
        description={`${event._count.registrations} inscritos · ${event._count.ageCategories} categorias de idade · ${event._count.weightClasses} faixas de peso`}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`/admin/eventos/${event.id}/categorias`}>
                <LayersIcon data-icon="inline-start" />
                Categorias e pesos
              </Link>
            </Button>
            {isPublic ? (
              <Button asChild variant="ghost">
                <Link href={`/inscricao/${event.slug}`} target="_blank">
                  <ExternalLinkIcon data-icon="inline-start" />
                  Página pública
                </Link>
              </Button>
            ) : null}
          </>
        }
      />

      {query.criado === "1" ? (
        <Alert role="status">
          <AlertDescription>
            Evento criado como rascunho. Agora cadastre as <strong>categorias e pesos</strong> e depois publique.
          </AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div className="space-y-1">
              <CardTitle>Situação</CardTitle>
              <CardDescription>
                Inscrições {event.status === "PUBLISHED" && event.registrationsEnabled ? "habilitadas" : "desabilitadas"}
              </CardDescription>
            </div>
            <EventStatusBadge status={event.status} />
          </CardHeader>
          <CardContent className="space-y-4">
            {blockers.length > 0 ? (
              <Alert>
                <AlertTitle>Para publicar, falta:</AlertTitle>
                <AlertDescription>
                  <ul className="list-disc space-y-1 pl-4">
                    {blockers.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </AlertDescription>
              </Alert>
            ) : null}
            <div className="flex flex-wrap gap-2">
              {actions.map((action) => {
                const ui = ACTION_UI[action];
                return (
                  <ActionButton
                    key={action}
                    action={eventStatusAction.bind(null, event.id, action)}
                    variant={ui.variant ?? "outline"}
                    successMessage={ui.success}
                    confirm={ui.confirm}
                  >
                    {ui.label}
                  </ActionButton>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Edital</CardTitle>
          </CardHeader>
          <CardContent>
            <NoticeUpload eventId={event.id} noticeFileUrl={event.noticeFileUrl} />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Configurações</CardTitle>
        </CardHeader>
        <CardContent>
          <EventForm eventId={event.id} defaultValues={toFormValues(event)} slugLocked={event.status !== "DRAFT"} />
        </CardContent>
      </Card>
    </div>
  );
}
