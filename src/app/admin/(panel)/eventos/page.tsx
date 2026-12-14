import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState } from "@/components/features/common/empty-state";
import { PageHeader } from "@/components/features/common/page-header";
import { EventStatusBadge } from "@/components/features/admin/event-status-badge";
import { formatEventDate } from "@/components/features/registration/event-card";
import { requireAdmin } from "@/server/auth/require-admin";
import { listAdminEvents } from "@/server/repositories/event-admin-repository";

export const metadata: Metadata = { title: "Eventos" };

export default function AdminEventosPage() {
  return (
    <>
      <PageHeader
        title="Eventos"
        description="Crie e gerencie competições, prazos, valores, edital e categorias."
        actions={
          <Button asChild>
            <Link href="/admin/eventos/novo">
              <PlusIcon data-icon="inline-start" />
              Novo evento
            </Link>
          </Button>
        }
      />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <EventList />
      </Suspense>
    </>
  );
}

async function EventList() {
  await requireAdmin();
  const events = await listAdminEvents();

  if (events.length === 0) {
    return <EmptyState title="Nenhum evento cadastrado" description="Clique em “Novo evento” para começar." />;
  }

  return (
    <>
      {/* Desktop */}
      <div className="hidden rounded-lg border md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Evento</TableHead>
              <TableHead>Data</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Inscritos</TableHead>
              <TableHead>Inscrições</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {events.map((event) => (
              <TableRow key={event.id}>
                <TableCell>
                  <Link href={`/admin/eventos/${event.id}`} className="font-medium underline-offset-4 hover:underline">
                    {event.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">{event.location}</p>
                </TableCell>
                <TableCell>{formatEventDate(event.eventDate)}</TableCell>
                <TableCell>
                  <EventStatusBadge status={event.status} />
                </TableCell>
                <TableCell className="text-right tabular-nums">{event._count.registrations}</TableCell>
                <TableCell>{event.status === "PUBLISHED" && event.registrationsEnabled ? "Abertas" : "Fechadas"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Mobile */}
      <ul className="space-y-3 md:hidden">
        {events.map((event) => (
          <li key={event.id}>
            <Link href={`/admin/eventos/${event.id}`} className="block">
              <Card>
                <CardContent className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-medium">{event.name}</p>
                    <EventStatusBadge status={event.status} />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {formatEventDate(event.eventDate)} · {event._count.registrations} inscritos
                  </p>
                </CardContent>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
