import "server-only";
import { db } from "@/server/db";
import type { CheckinEntry } from "@/server/services/checkin-service";

/** Status de evento cuja checagem é pública. */
const PUBLIC_STATUSES = ["PUBLISHED", "REGISTRATION_CLOSED", "FINISHED"] as const;

export function listCheckinEvents() {
  return db.event.findMany({
    where: { status: { in: [...PUBLIC_STATUSES] } },
    orderBy: { eventDate: "desc" },
    select: {
      id: true,
      slug: true,
      name: true,
      eventDate: true,
      location: true,
      _count: { select: { registrations: { where: { status: { not: "CANCELLED" } } } } },
    },
  });
}

export function findCheckinEvent(slug: string) {
  return db.event.findFirst({
    where: { slug, status: { in: [...PUBLIC_STATUSES] } },
    select: { id: true, slug: true, name: true, eventDate: true, location: true },
  });
}

/**
 * Inscrições (pendentes e confirmadas) de um evento/sexo.
 * Seleciona SOMENTE dados públicos: nunca CPF, e-mail, telefone ou data de nascimento.
 */
export async function listCheckinEntries(eventId: string, sex: "MASCULINO" | "FEMININO"): Promise<CheckinEntry[]> {
  const rows = await db.registration.findMany({
    where: { eventId, status: { in: ["PENDING_PAYMENT", "CONFIRMED"] }, division: { sex } },
    select: {
      registrationNumber: true,
      athleteName: true,
      team: true,
      absolute: true,
      status: true,
      division: {
        select: {
          id: true,
          fightArea: true,
          belt: { select: { id: true, name: true, displayOrder: true } },
          ageCategory: { select: { id: true, name: true, displayOrder: true } },
          weightClass: { select: { id: true, name: true, displayOrder: true } },
        },
      },
    },
  });

  return rows.map(({ division, status, ...row }) => ({
    ...row,
    // O filtro do where garante que não há CANCELLED aqui.
    status: status === "CONFIRMED" ? "CONFIRMED" : "PENDING_PAYMENT",
    divisionId: division.id,
    fightArea: division.fightArea,
    belt: division.belt,
    ageCategory: division.ageCategory,
    weightClass: division.weightClass,
  }));
}
