import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/features/common/page-header";
import { EventStructureEditor } from "@/components/features/admin/event-structure-editor";
import { formatEventDate } from "@/components/features/registration/event-card";
import { requireAdmin } from "@/server/auth/require-admin";
import {
  getEventStructureForAdmin,
  listEventsWithStructure,
} from "@/server/repositories/category-admin-repository";
import { getAdminEvent } from "@/server/repositories/event-admin-repository";

export const metadata: Metadata = { title: "Categorias e pesos" };

type Props = PageProps<"/admin/eventos/[id]/categorias">;

export default function EventCategoriesPage({ params }: Props) {
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: Pick<Props, "params">) {
  await requireAdmin();
  const { id } = await params;
  const event = await getAdminEvent(id);
  if (!event) notFound();

  const [categories, sources] = await Promise.all([getEventStructureForAdmin(id), listEventsWithStructure(id)]);

  return (
    <>
      <PageHeader
        title={`Categorias e pesos — ${event.name}`}
        description="Categorias de idade e faixas de peso por sexo. Categorias e pesos com inscritos não podem ser excluídos."
        actions={
          <Link href={`/admin/eventos/${event.id}`} className="text-sm underline underline-offset-4">
            Voltar ao evento
          </Link>
        }
      />
      <EventStructureEditor
        eventId={event.id}
        categories={categories}
        copySources={sources.map((s) => ({
          id: s.id,
          label: `${s.name} (${formatEventDate(s.eventDate)}) — ${s._count.ageCategories} categorias, ${s._count.weightClasses} pesos`,
        }))}
      />
    </>
  );
}
