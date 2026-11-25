import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronRightIcon } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/features/common/empty-state";
import { PageHeader } from "@/components/features/common/page-header";
import { formatEventDate } from "@/components/features/registration/event-card";
import { listCheckinEvents } from "@/server/repositories/checkin-repository";

export const metadata: Metadata = { title: "Checagem de atletas" };

export default function ChecagemPage() {
  return (
    <>
      <PageHeader title="Checagem de atletas" description="Escolha a competição para ver os atletas inscritos." />
      <Suspense fallback={<Skeleton className="h-32 w-full rounded-xl" />}>
        <EventList />
      </Suspense>
    </>
  );
}

async function EventList() {
  await connection();
  const events = await listCheckinEvents();

  if (events.length === 0) {
    return <EmptyState title="Nenhuma competição disponível" description="Ainda não há competições publicadas." />;
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((event) => (
        <li key={event.id}>
          <Link
            href={`/checagem/${event.slug}`}
            className="block h-full rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <Card className="h-full transition-colors hover:bg-muted/50">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <div className="space-y-1">
                  <CardTitle>{event.name}</CardTitle>
                  <CardDescription>
                    {formatEventDate(event.eventDate)} · {event.location}
                  </CardDescription>
                  <CardDescription>{event._count.registrations} inscritos</CardDescription>
                </div>
                <ChevronRightIcon className="size-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </CardHeader>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}
