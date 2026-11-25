import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import {
  CpfAlreadyRegisteredError,
  type AthleteEditableRecord,
  type AthleteServiceDeps,
  type EventWeightStructure,
  type ProfileChange,
} from "@/server/services/athlete-service";

type Tx = Prisma.TransactionClient;

const athleteEditSelect = {
  id: true,
  cpf: true,
  fullName: true,
  email: true,
  phone: true,
  city: true,
  state: true,
  birthDate: true,
  sex: true,
  team: true,
  beltId: true,
  currentWeightClassId: true,
  currentWeightClass: { select: { eventId: true } },
  consents: {
    orderBy: { acceptedAt: "desc" },
    take: 1,
    select: { guardianName: true, guardianCpf: true },
  },
} satisfies Prisma.AthleteSelect;

export async function findAthleteForEdit(client: Tx | typeof db, id: string): Promise<AthleteEditableRecord | null> {
  const athlete = await client.athlete.findUnique({ where: { id }, select: athleteEditSelect });
  if (!athlete) return null;
  const { currentWeightClass, consents, ...rest } = athlete;
  return {
    ...rest,
    currentWeightClassEventId: currentWeightClass?.eventId ?? null,
    guardianName: consents[0]?.guardianName ?? null,
    guardianCpf: consents[0]?.guardianCpf ?? null,
  };
}

/** Grava alteração de cadastro + consentimento + auditoria, dentro da transação recebida. */
export async function applyProfileChange(
  tx: Tx,
  athleteId: string,
  change: ProfileChange,
  action: string,
): Promise<void> {
  if (!change.changed) return;
  await tx.athlete.update({ where: { id: athleteId }, data: change.fields });
  if (change.consent) {
    await tx.consentRecord.create({ data: { athleteId, ...change.consent } });
  }
  await tx.auditLog.create({
    data: {
      actorType: "ATHLETE",
      action,
      entityType: "Athlete",
      entityId: athleteId,
      before: change.before,
      after: change.after,
    },
  });
}

export async function findEventWeightStructure(
  client: Tx | typeof db,
  eventId: string,
): Promise<EventWeightStructure | null> {
  const event = await client.event.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      name: true,
      eventDate: true,
      ageCategories: { select: { id: true, name: true, minAge: true, maxAge: true, displayOrder: true } },
      weightClasses: {
        select: { id: true, name: true, sex: true, ageCategoryId: true, minKg: true, maxKg: true, displayOrder: true },
      },
    },
  });
  if (!event) return null;
  return {
    eventId: event.id,
    eventName: event.name,
    eventDate: event.eventDate,
    ageCategories: event.ageCategories,
    weightClasses: event.weightClasses.map((w) => ({
      ...w,
      minKg: w.minKg === null ? null : w.minKg.toNumber(),
      maxKg: w.maxKg === null ? null : w.maxKg.toNumber(),
    })),
  };
}

/** Implementação Prisma das dependências do serviço de atleta. */
export const athleteRepository: AthleteServiceDeps = {
  async findAthleteIdentityByCpf(cpf) {
    return db.athlete.findUnique({ where: { cpf }, select: { id: true, birthDate: true } });
  },

  async findBeltById(id) {
    return db.belt.findUnique({
      where: { id },
      select: { id: true, name: true, audience: true, active: true },
    });
  },

  async createAthlete(data, consent) {
    try {
      return await db.athlete.create({
        data: { ...data, consents: { create: consent } },
        select: { id: true },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new CpfAlreadyRegisteredError();
      }
      throw error;
    }
  },

  findAthleteForEdit: (id) => findAthleteForEdit(db, id),

  findEventWeightStructure: (eventId) => findEventWeightStructure(db, eventId),

  async saveAthleteProfile(id, change) {
    await db.$transaction((tx) => applyProfileChange(tx, id, change, "athlete.profile_update"));
  },
};

// -----------------------------------------------------------------------------
// Consultas de leitura usadas pelas telas
// -----------------------------------------------------------------------------

export function listActiveBelts() {
  return db.belt.findMany({
    where: { active: true },
    orderBy: { displayOrder: "asc" },
    select: { id: true, name: true, audience: true },
  });
}

export type ActiveBelt = Awaited<ReturnType<typeof listActiveBelts>>[number];

/** Dados exibidos em "Meus dados". Nunca inclui campos de outros atletas. */
export async function findAthleteProfile(id: string) {
  const athlete = await db.athlete.findUnique({
    where: { id },
    select: {
      ...athleteEditSelect,
      registrations: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          registrationNumber: true,
          status: true,
          absolute: true,
          beltName: true,
          ageCategoryName: true,
          weightClassName: true,
          team: true,
          event: { select: { name: true, slug: true, eventDate: true, location: true } },
        },
      },
    },
  });
  if (!athlete) return null;
  const { consents, currentWeightClass, ...rest } = athlete;
  return {
    ...rest,
    currentWeightClassEventId: currentWeightClass?.eventId ?? null,
    guardianName: consents[0]?.guardianName ?? null,
    guardianCpf: consents[0]?.guardianCpf ?? null,
  };
}

export type AthleteProfile = NonNullable<Awaited<ReturnType<typeof findAthleteProfile>>>;
