import Link from "next/link";
import { CalendarIcon, FileTextIcon, MapPinIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrencyFromCents, formatDateTime } from "@/lib/format";
import type { OpenEvent } from "@/server/repositories/registration-repository";

const eventDateFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "2-digit",
  month: "long",
  year: "numeric",
});

export function formatEventDate(date: Date): string {
  return eventDateFormatter.format(date);
}

export function EventCard({ event }: { event: OpenEvent }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="text-lg">{event.name}</CardTitle>
        <CardDescription className="space-y-1">
          <span className="flex items-center gap-2">
            <CalendarIcon className="size-4 shrink-0" aria-hidden="true" />
            {formatEventDate(event.eventDate)}
          </span>
          <span className="flex items-center gap-2">
            <MapPinIcon className="size-4 shrink-0" aria-hidden="true" />
            {event.location}
          </span>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-1 text-sm">
        <p>
          Inscrição: <strong>{formatCurrencyFromCents(event.priceCents)}</strong>
          {event.offersAbsolute && event.absolutePriceCents !== null ? (
            <> · Absoluto: +{formatCurrencyFromCents(event.absolutePriceCents)}</>
          ) : null}
        </p>
        <p className="text-muted-foreground">Inscrições até {formatDateTime(event.registrationClosesAt)}</p>
      </CardContent>
      <CardFooter className="mt-auto flex flex-wrap gap-2">
        <Button asChild>
          <Link href={`/inscricao/${event.slug}`}>Inscrever-se</Link>
        </Button>
        {event.noticeFileUrl ? (
          <Button asChild variant="outline">
            <a href={event.noticeFileUrl} target="_blank" rel="noopener noreferrer">
              <FileTextIcon data-icon="inline-start" />
              Edital
            </a>
          </Button>
        ) : null}
      </CardFooter>
    </Card>
  );
}
