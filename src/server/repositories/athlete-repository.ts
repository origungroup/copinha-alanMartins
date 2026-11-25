import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import {
  CpfAlreadyRegisteredError,
  type AthleteServiceDeps,
  type EventWeightStructure,
} from "@/server/services/athlete-service";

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

  async findAthleteForEdit(id) {
    const athlete = await db.athlete.findUnique({
      where: { id },
      select: {
        id: true,
        fullName: true,
        beltId: true,
        birthDate: true,
        sex: true,
        currentWeightClassId: true,
        currentWeightClass: { select: { eventId: true } },
      },
    });
    if (!athlete) return null;
    const { currentWeightClass, ...rest } = athlete;
    return { ...rest, currentWeightClassEventId: currentWeightClass?.eventId ?? null };
  },

  async findEventWeightStructure(eventId): Promise<EventWeightStructure | null> {
    const event = await db.event.findUnique({
      where: { id: eventId },
      select: {
        id: true,
        name: true,
        eventDate: true,
        ageCategories: {
          select: { id: true, name: true, minAge: true, maxAge: true, displayOrder: true },
        },
        weightClasses: {
          select: {
            id: true,
            name: true,
            sex: true,
            ageCategoryId: true,
            minKg: true,
            maxKg: true,
            displayOrder: true,
          },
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
  },

  async updateAthleteOwnData(id, before, after) {
    await db.$transaction([
      db.athlete.update({
        where: { id },
        data: {
          fullName: after.fullName,
          beltId: after.beltId,
          currentWeightClassId: after.currentWeightClassId,
        },
      }),
      db.auditLog.create({
        data: {
          actorType: "ATHLETE",
          action: "athlete.self_update",
          entityType: "Athlete",
          entityId: id,
          before: { ...before },
          after: { ...after },
        },
      }),
    ]);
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
export function findAthleteProfile(id: string) {
  return db.athlete.findUnique({
    where: { id },
    select: {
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
      belt: { select: { name: true } },
      currentWeightClassId: true,
      currentWeightClass: { select: { name: true, event: { select: { id: true } } } },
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
          event: { select: { name: true, eventDate: true, location: true } },
        },
      },
    },
  });
}

export type AthleteProfile = NonNullable<Awaited<ReturnType<typeof findAthleteProfile>>>;
