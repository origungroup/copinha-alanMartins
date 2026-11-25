import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import {
  applyProfileChange,
  athleteRepository,
  findAthleteForEdit,
  findEventWeightStructure,
} from "@/server/repositories/athlete-repository";
import {
  AlreadyRegisteredError,
  getRegistrationAvailability,
  RegistrationClosedError,
  type RegistrationDeps,
  type RegistrationEvent,
} from "@/server/services/registration-service";

const eventRegistrationSelect = {
  id: true,
  name: true,
  eventDate: true,
  status: true,
  registrationsEnabled: true,
  registrationOpensAt: true,
  registrationClosesAt: true,
  priceCents: true,
  offersAbsolute: true,
  absolutePriceCents: true,
} satisfies Prisma.EventSelect;

async function loadRegistrationEvent(where: Prisma.EventWhereUniqueInput): Promise<RegistrationEvent | null> {
  const event = await db.event.findUnique({ where, select: eventRegistrationSelect });
  if (!event) return null;
  const structure = await findEventWeightStructure(db, event.id);
  if (!structure) return null;
  return { ...event, structure };
}

export const registrationRepository: RegistrationDeps = {
  findBeltById: athleteRepository.findBeltById,
  findAthleteForEdit: (id) => findAthleteForEdit(db, id),
  findRegistrationEvent: (eventId) => loadRegistrationEvent({ id: eventId }),

  findExistingRegistration(eventId, athleteId) {
    return db.registration.findUnique({
      where: { eventId_athleteId: { eventId, athleteId } },
      select: { registrationNumber: true },
    });
  },

  async persistRegistration(cmd) {
    try {
      return await db.$transaction(async (tx) => {
        // Incrementar o contador bloqueia a linha do evento até o fim da transação:
        // inscrições simultâneas no mesmo evento são serializadas (sem números repetidos).
        const event = await tx.event.update({
          where: { id: cmd.eventId },
          data: { registrationSequence: { increment: 1 } },
          select: {
            registrationSequence: true,
            status: true,
            registrationsEnabled: true,
            registrationOpensAt: true,
            registrationClosesAt: true,
          },
        });
        if (!getRegistrationAvailability(event, cmd.now).open) throw new RegistrationClosedError();

        const existing = await tx.registration.findUnique({
          where: { eventId_athleteId: { eventId: cmd.eventId, athleteId: cmd.athleteId } },
          select: { id: true },
        });
        if (existing) throw new AlreadyRegisteredError();

        const division = await tx.division.upsert({
          where: { eventId_sex_beltId_ageCategoryId_weightClassId: { eventId: cmd.eventId, ...cmd.division } },
          update: {},
          create: { eventId: cmd.eventId, ...cmd.division },
          select: { id: true },
        });

        const registration = await tx.registration.create({
          data: {
            eventId: cmd.eventId,
            athleteId: cmd.athleteId,
            divisionId: division.id,
            registrationNumber: event.registrationSequence,
            absolute: cmd.absolute,
            status: "PENDING_PAYMENT",
            ...cmd.snapshot,
            payments: {
              create: {
                amountCents: cmd.amountCents,
                status: "PENDING",
                method: "PIX",
                expiresAt: cmd.paymentExpiresAt,
              },
            },
          },
          select: { id: true, registrationNumber: true },
        });

        await applyProfileChange(tx, cmd.athleteId, cmd.profile, "athlete.profile_update_on_registration");
        await tx.auditLog.create({
          data: {
            actorType: "ATHLETE",
            action: "registration.create",
            entityType: "Registration",
            entityId: registration.id,
            after: {
              eventId: cmd.eventId,
              athleteId: cmd.athleteId,
              registrationNumber: registration.registrationNumber,
              divisionId: division.id,
              absolute: cmd.absolute,
              amountCents: cmd.amountCents,
            },
          },
        });

        return { registrationNumber: registration.registrationNumber };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AlreadyRegisteredError();
      }
      throw error;
    }
  },
};

// -----------------------------------------------------------------------------
// Consultas das telas de inscrição
// -----------------------------------------------------------------------------

/** Regra 3: marca como REGISTRATION_CLOSED os eventos publicados com prazo vencido. */
export async function closeExpiredEvents(now: Date): Promise<void> {
  await db.event.updateMany({
    where: { status: "PUBLISHED", registrationClosesAt: { lt: now } },
    data: { status: "REGISTRATION_CLOSED" },
  });
}

/** Eventos com inscrições abertas agora. */
export async function listOpenEvents(now: Date) {
  await closeExpiredEvents(now);
  return db.event.findMany({
    where: {
      status: "PUBLISHED",
      registrationsEnabled: true,
      registrationOpensAt: { lte: now },
      registrationClosesAt: { gte: now },
    },
    orderBy: { eventDate: "asc" },
    select: {
      id: true,
      slug: true,
      name: true,
      location: true,
      eventDate: true,
      registrationClosesAt: true,
      priceCents: true,
      offersAbsolute: true,
      absolutePriceCents: true,
      noticeFileUrl: true,
    },
  });
}

export type OpenEvent = Awaited<ReturnType<typeof listOpenEvents>>[number];

/** Evento para a tela de inscrição (somente eventos visíveis ao público). */
export async function findPublicEventBySlug(slug: string, now: Date) {
  await closeExpiredEvents(now);
  const event = await db.event.findUnique({
    where: { slug },
    select: { ...eventRegistrationSelect, slug: true, location: true, noticeFileUrl: true },
  });
  if (!event || event.status === "DRAFT" || event.status === "INACTIVE") return null;
  const structure = await findEventWeightStructure(db, event.id);
  if (!structure) return null;
  return { ...event, structure };
}

export type PublicEvent = NonNullable<Awaited<ReturnType<typeof findPublicEventBySlug>>>;

export function findEventSummaryBySlug(slug: string) {
  return db.event.findUnique({
    where: { slug },
    select: { id: true, name: true, eventDate: true, location: true },
  });
}

/** Inscrição do atleta no evento, com o pagamento mais recente (tela de confirmação). */
export function findAthleteRegistration(eventId: string, athleteId: string) {
  return db.registration.findUnique({
    where: { eventId_athleteId: { eventId, athleteId } },
    select: {
      registrationNumber: true,
      status: true,
      absolute: true,
      athleteName: true,
      beltName: true,
      ageCategoryName: true,
      weightClassName: true,
      team: true,
      createdAt: true,
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { amountCents: true, status: true, expiresAt: true },
      },
    },
  });
}

export type AthleteRegistration = NonNullable<Awaited<ReturnType<typeof findAthleteRegistration>>>;
