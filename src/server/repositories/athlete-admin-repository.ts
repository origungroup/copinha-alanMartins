import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { normalizeCpf } from "@/lib/cpf";
import { athleteRepository, findAthleteForEdit } from "@/server/repositories/athlete-repository";
import { recordAdminAudit } from "@/server/repositories/audit-repository";
import { CpfAlreadyRegisteredError, type AdminAthleteDeps } from "@/server/services/athlete-service";

export const ATHLETES_PAGE_SIZE = 20;

/** Busca por nome, academia ou CPF (só dígitos), paginada. */
export async function searchAthletes(query: string, page: number) {
  const q = query.trim();
  const digits = normalizeCpf(q);
  const where: Prisma.AthleteWhereInput = q
    ? {
        OR: [
          { fullName: { contains: q, mode: "insensitive" } },
          { team: { contains: q, mode: "insensitive" } },
          ...(digits.length >= 3 ? [{ cpf: { startsWith: digits } }] : []),
        ],
      }
    : {};

  const [total, athletes] = await Promise.all([
    db.athlete.count({ where }),
    db.athlete.findMany({
      where,
      orderBy: { fullName: "asc" },
      skip: (page - 1) * ATHLETES_PAGE_SIZE,
      take: ATHLETES_PAGE_SIZE,
      select: {
        id: true,
        cpf: true,
        fullName: true,
        team: true,
        city: true,
        state: true,
        sex: true,
        birthDate: true,
        belt: { select: { name: true } },
        _count: { select: { registrations: true } },
      },
    }),
  ]);
  return { total, athletes, pageCount: Math.max(1, Math.ceil(total / ATHLETES_PAGE_SIZE)) };
}

export type AdminAthleteListItem = Awaited<ReturnType<typeof searchAthletes>>["athletes"][number];

export async function getAdminAthlete(id: string) {
  const [athlete, registrations] = await Promise.all([
    findAthleteForEdit(db, id),
    db.registration.findMany({
      where: { athleteId: id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        registrationNumber: true,
        status: true,
        beltName: true,
        ageCategoryName: true,
        weightClassName: true,
        event: { select: { name: true, eventDate: true } },
      },
    }),
  ]);
  return athlete ? { athlete, registrations } : null;
}

export const adminAthleteRepository: AdminAthleteDeps = {
  findAthleteForEdit: athleteRepository.findAthleteForEdit,
  findAthleteIdentityByCpf: athleteRepository.findAthleteIdentityByCpf,
  findBeltById: athleteRepository.findBeltById,
  findEventWeightStructure: athleteRepository.findEventWeightStructure,

  async saveAdminUpdate(id, change, newCpf, adminUserId) {
    try {
      await db.$transaction(async (tx) => {
        await tx.athlete.update({
          where: { id },
          data: { ...change.fields, ...(newCpf ? { cpf: newCpf } : {}) },
        });
        if (change.consent) await tx.consentRecord.create({ data: { athleteId: id, ...change.consent } });
        await recordAdminAudit(tx, {
          adminUserId,
          action: "athlete.admin_update",
          entityType: "Athlete",
          entityId: id,
          before: change.before,
          after: change.after,
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new CpfAlreadyRegisteredError();
      }
      throw error;
    }
  },
};
