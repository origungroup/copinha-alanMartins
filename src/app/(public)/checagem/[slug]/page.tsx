import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/features/common/empty-state";
import { PageHeader } from "@/components/features/common/page-header";
import { CheckinFilters } from "@/components/features/checkin/checkin-filters";
import { CheckinGroups } from "@/components/features/checkin/checkin-groups";
import { formatEventDate } from "@/components/features/registration/event-card";
import { cn } from "@/lib/utils";
import { findCheckinEvent, listCheckinEntries } from "@/server/repositories/checkin-repository";
import {
  buildCheckinFilterOptions,
  CHECKIN_LISTS,
  filterCheckinEntries,
  groupCheckinEntries,
  parseCheckinFilters,
  parseCheckinList,
} from "@/server/services/checkin-service";

export const metadata: Metadata = { title: "Checagem de atletas" };

type Props = PageProps<"/checagem/[slug]">;

export default function ChecagemEventPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <ChecagemContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ChecagemContent({ params, searchParams }: Props) {
  const [{ slug }, query] = await Promise.all([params, searchParams]);
  const event = await findCheckinEvent(slug);
  if (!event) notFound();

  const basePath = `/checagem/${event.slug}`;
  const list = parseCheckinList(query.lista);
  const header = (
    <PageHeader
      title={`Checagem — ${event.name}`}
      description={`${formatEventDate(event.eventDate)} · ${event.location}`}
    />
  );

  // Passo 1: antes de exibir os atletas, pergunta qual lista.
  if (!list) {
    return (
      <>
        {header}
        <section aria-labelledby="lista-title" className="mx-auto max-w-lg space-y-4 py-6 text-center">
          <h2 id="lista-title" className="text-lg font-semibold">
            Qual checagem você quer ver?
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {CHECKIN_LISTS.map((option) => (
              <Button key={option.param} asChild size="lg" variant="outline" className="h-16 text-base whitespace-normal">
                <Link href={`${basePath}?lista=${option.param}`}>{option.label}</Link>
              </Button>
            ))}
          </div>
        </section>
      </>
    );
  }

  // Passo 2: inscritos (pagos ou não) da lista escolhida.
  const urlFilters = parseCheckinFilters(query);
  const allOfSex = await listCheckinEntries(event.id, list.sex);
  // Listas do absoluto: só quem se inscreveu no absoluto.
  const entries = list.absolute ? allOfSex.filter((e) => e.absolute) : allOfSex;
  const filtered = filterCheckinEntries(entries, list.absolute ? { ...urlFilters, weightClassId: undefined } : urlFilters);
  const groups = groupCheckinEntries(filtered, list.absolute);
  const confirmed = filtered.filter((e) => e.status === "CONFIRMED").length;

  return (
    <>
      {header}

      <nav aria-label="Lista" className="-mx-4 mb-4 overflow-x-auto px-4">
        <div className="inline-flex gap-1 rounded-lg border p-1">
          {CHECKIN_LISTS.map((option) => {
            const active = option.param === list.param;
            return (
              <Link
                key={option.param}
                href={`${basePath}?lista=${option.param}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-colors",
                  active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="space-y-4">
        <CheckinFilters
          key={list.param}
          basePath={basePath}
          list={list.param}
          absolute={list.absolute}
          current={urlFilters}
          options={buildCheckinFilterOptions(entries)}
        />

        <div className="flex flex-col gap-1 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p aria-live="polite">
            <strong className="tabular-nums">{filtered.length}</strong> atletas em{" "}
            <strong className="tabular-nums">{groups.length}</strong> {groups.length === 1 ? "grupo" : "grupos"} ·{" "}
            <span className="tabular-nums">{confirmed}</span> confirmados
          </p>
          <p className="text-xs text-muted-foreground">
            CONFIRMADO = inscrição paga · sem marcação = pagamento pendente
          </p>
        </div>

        {groups.length > 0 ? (
          <CheckinGroups groups={groups} />
        ) : (
          <EmptyState
            title={entries.length === 0 ? "Nenhum atleta inscrito" : "Nenhum atleta encontrado"}
            description={
              entries.length === 0
                ? `Ainda não há inscrições em ${list.label}.`
                : "Nenhum atleta corresponde aos filtros. Tente limpar a busca."
            }
          />
        )}
      </div>
    </>
  );
}

function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
