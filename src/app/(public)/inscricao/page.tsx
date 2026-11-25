import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/features/common/empty-state";
import { PageHeader } from "@/components/features/common/page-header";
import { EventCard } from "@/components/features/registration/event-card";
import { listOpenEvents } from "@/server/repositories/registration-repository";

export const metadata: Metadata = { title: "Inscrição em competição" };

export default function InscricaoPage() {
  return (
    <>
      <PageHeader title="Inscrição em competição" description="Competições com inscrições abertas." />
      <Suspense fallback={<EventsSkeleton />}>
        <OpenEventsList />
      </Suspense>
    </>
  );
}

async function OpenEventsList() {
  await connection();
  const events = await listOpenEvents(new Date());

  if (events.length === 0) {
    return (
      <EmptyState
        title="Nenhuma competição com inscrições abertas"
        description="Volte em breve: novas competições aparecerão aqui assim que as inscrições forem abertas."
      />
    );
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((event) => (
        <li key={event.id}>
          <EventCard event={event} />
        </li>
      ))}
    </ul>
  );
}

function EventsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Carregando competições">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-56 rounded-xl" />
      ))}
    </div>
  );
}
