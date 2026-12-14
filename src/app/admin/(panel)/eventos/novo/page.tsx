import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/features/common/page-header";
import { EMPTY_EVENT_FORM, EventForm } from "@/components/features/admin/event-form";

export const metadata: Metadata = { title: "Novo evento" };

export default function NovoEventoPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Novo evento"
        description="O evento é criado como rascunho. Depois cadastre as categorias e publique."
        actions={
          <Link href="/admin/eventos" className="text-sm underline underline-offset-4">
            Voltar
          </Link>
        }
      />
      <Card>
        <CardContent>
          <EventForm eventId={null} defaultValues={EMPTY_EVENT_FORM} slugLocked={false} />
        </CardContent>
      </Card>
    </div>
  );
}
