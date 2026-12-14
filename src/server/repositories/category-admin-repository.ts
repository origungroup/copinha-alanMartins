import "server-only";
import { Prisma, type Sex } from "@prisma/client";
import { db } from "@/server/db";
import type {
  AgeCategoryFormData,
  BeltFormData,
  WeightClassFormData,
} from "@/lib/validation/admin";
import { recordAdminAudit, toAuditJson } from "@/server/repositories/audit-repository";
import type { GeneratedWeightClass } from "@/server/services/weight-class";

export class InUseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InUseError";
  }
}

export class DuplicateNameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DuplicateNameError";
  }
}

function rethrowUnique(error: unknown, message: string): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    throw new DuplicateNameError(message);
  }
  throw error;
}

// -----------------------------------------------------------------------------
// Faixas (globais)
// -----------------------------------------------------------------------------

export function listAllBelts() {
  return db.belt.findMany({
    orderBy: { displayOrder: "asc" },
    select: {
      id: true,
      name: true,
      audience: true,
      displayOrder: true,
      active: true,
      _count: { select: { athletes: true, divisions: true } },
    },
  });
}

export type AdminBelt = Awaited<ReturnType<typeof listAllBelts>>[number];

export async function saveBelt(id: string | null, data: BeltFormData, adminUserId: string): Promise<void> {
  try {
    await db.$transaction(async (tx) => {
      const before = id ? await tx.belt.findUniqueOrThrow({ where: { id } }) : null;
      const belt = id
        ? await tx.belt.update({ where: { id }, data })
        : await tx.belt.create({ data });
      await recordAdminAudit(tx, {
        adminUserId,
        action: id ? "belt.update" : "belt.create",
        entityType: "Belt",
        entityId: belt.id,
        before: before ? toAuditJson(before) : null,
        after: toAuditJson(belt),
      });
    });
  } catch (error) {
    rethrowUnique(error, "Já existe uma faixa com este nome.");
  }
}

// -----------------------------------------------------------------------------
// Estrutura de categorias do evento
// -----------------------------------------------------------------------------

export async function getEventStructureForAdmin(eventId: string) {
  const ageCategories = await db.ageCategory.findMany({
    where: { eventId },
    orderBy: [{ displayOrder: "asc" }, { minAge: "asc" }],
    select: {
      id: true,
      name: true,
      minAge: true,
      maxAge: true,
      displayOrder: true,
      _count: { select: { divisions: true } },
      weightClasses: {
        orderBy: [{ sex: "asc" }, { displayOrder: "asc" }],
        select: {
          id: true,
          name: true,
          sex: true,
          minKg: true,
          maxKg: true,
          displayOrder: true,
          _count: { select: { divisions: true } },
        },
      },
    },
  });

  return ageCategories.map(({ _count, weightClasses, ...category }) => ({
    ...category,
    inUse: _count.divisions > 0,
    weightClasses: weightClasses.map(({ _count: wc, minKg, maxKg, ...w }) => ({
      ...w,
      minKg: minKg === null ? null : minKg.toNumber(),
      maxKg: maxKg === null ? null : maxKg.toNumber(),
      inUse: wc.divisions > 0,
    })),
  }));
}

export type AdminAgeCategory = Awaited<ReturnType<typeof getEventStructureForAdmin>>[number];
export type AdminWeightClass = AdminAgeCategory["weightClasses"][number];

export async function saveAgeCategory(
  eventId: string,
  id: string | null,
  data: AgeCategoryFormData,
  adminUserId: string,
): Promise<void> {
  try {
    await db.$transaction(async (tx) => {
      const before = id ? await tx.ageCategory.findFirstOrThrow({ where: { id, eventId } }) : null;
      const category = id
        ? await tx.ageCategory.update({ where: { id }, data })
        : await tx.ageCategory.create({ data: { ...data, eventId } });
      await recordAdminAudit(tx, {
        adminUserId,
        action: id ? "age_category.update" : "age_category.create",
        entityType: "AgeCategory",
        entityId: category.id,
        before: before ? toAuditJson(before) : null,
        after: toAuditJson(category),
      });
    });
  } catch (error) {
    rethrowUnique(error, "Já existe uma categoria com este nome neste evento.");
  }
}

export async function deleteAgeCategory(eventId: string, id: string, adminUserId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const category = await tx.ageCategory.findFirstOrThrow({
      where: { id, eventId },
      include: { _count: { select: { divisions: true } } },
    });
    if (category._count.divisions > 0) {
      throw new InUseError("Esta categoria já tem atletas inscritos e não pode ser excluída.");
    }
    // Faixas de peso da categoria são removidas em cascata.
    await tx.ageCategory.delete({ where: { id } });
    await recordAdminAudit(tx, {
      adminUserId,
      action: "age_category.delete",
      entityType: "AgeCategory",
      entityId: id,
      before: toAuditJson(category),
    });
  });
}

async function findCategoryOfEvent(tx: Prisma.TransactionClient, eventId: string, ageCategoryId: string) {
  return tx.ageCategory.findFirstOrThrow({ where: { id: ageCategoryId, eventId }, select: { id: true } });
}

export async function saveWeightClass(
  eventId: string,
  ageCategoryId: string,
  sex: Sex,
  id: string | null,
  data: WeightClassFormData,
  adminUserId: string,
): Promise<void> {
  try {
    await db.$transaction(async (tx) => {
      await findCategoryOfEvent(tx, eventId, ageCategoryId);
      const before = id ? await tx.weightClass.findFirstOrThrow({ where: { id, ageCategoryId } }) : null;
      const weightClass = id
        ? await tx.weightClass.update({ where: { id }, data })
        : await tx.weightClass.create({ data: { ...data, eventId, ageCategoryId, sex } });
      await recordAdminAudit(tx, {
        adminUserId,
        action: id ? "weight_class.update" : "weight_class.create",
        entityType: "WeightClass",
        entityId: weightClass.id,
        before: before ? toAuditJson(before) : null,
        after: toAuditJson(weightClass),
      });
    });
  } catch (error) {
    rethrowUnique(error, "Já existe uma faixa de peso com este nome nesta categoria/sexo.");
  }
}

export async function deleteWeightClass(eventId: string, id: string, adminUserId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const weightClass = await tx.weightClass.findFirstOrThrow({
      where: { id, eventId },
      include: { _count: { select: { divisions: true } } },
    });
    if (weightClass._count.divisions > 0) {
      throw new InUseError("Esta faixa de peso já tem atletas inscritos e não pode ser excluída.");
    }
    await tx.weightClass.delete({ where: { id } });
    await recordAdminAudit(tx, {
      adminUserId,
      action: "weight_class.delete",
      entityType: "WeightClass",
      entityId: id,
      before: toAuditJson(weightClass),
    });
  });
}

/**
 * Substitui as faixas de peso de uma categoria/sexo pelas geradas a partir dos limites.
 * Bloqueado se alguma faixa atual já tiver inscritos.
 */
export async function replaceWeightClasses(
  eventId: string,
  ageCategoryId: string,
  sex: Sex,
  generated: readonly GeneratedWeightClass[],
  adminUserId: string,
): Promise<void> {
  await db.$transaction(async (tx) => {
    await findCategoryOfEvent(tx, eventId, ageCategoryId);
    const current = await tx.weightClass.findMany({
      where: { ageCategoryId, sex },
      include: { _count: { select: { divisions: true } } },
    });
    if (current.some((w) => w._count.divisions > 0)) {
      throw new InUseError("Há faixas de peso com atletas inscritos; edite-as individualmente.");
    }
    await tx.weightClass.deleteMany({ where: { ageCategoryId, sex } });
    await tx.weightClass.createMany({
      data: generated.map((w) => ({ ...w, eventId, ageCategoryId, sex })),
    });
    await recordAdminAudit(tx, {
      adminUserId,
      action: "weight_class.generate",
      entityType: "AgeCategory",
      entityId: ageCategoryId,
      before: toAuditJson(current.map((w) => w.name)),
      after: toAuditJson({ sex, classes: generated.map((w) => w.name) }),
    });
  });
}

/** Eventos que têm estrutura de categorias para copiar. */
export function listEventsWithStructure(excludeEventId: string) {
  return db.event.findMany({
    where: { id: { not: excludeEventId }, ageCategories: { some: {} } },
    orderBy: { eventDate: "desc" },
    select: { id: true, name: true, eventDate: true, _count: { select: { ageCategories: true, weightClasses: true } } },
  });
}

/** Copia categorias de idade e faixas de peso de outro evento (o destino deve estar vazio). */
export async function copyEventStructure(
  sourceEventId: string,
  targetEventId: string,
  adminUserId: string,
): Promise<{ ageCategories: number; weightClasses: number }> {
  return db.$transaction(async (tx) => {
    const existing = await tx.ageCategory.count({ where: { eventId: targetEventId } });
    if (existing > 0) {
      throw new InUseError("Este evento já tem categorias. Exclua-as antes de copiar outra estrutura.");
    }
    const source = await tx.ageCategory.findMany({
      where: { eventId: sourceEventId },
      include: { weightClasses: true },
    });

    let weightClasses = 0;
    for (const category of source) {
      const created = await tx.ageCategory.create({
        data: {
          eventId: targetEventId,
          name: category.name,
          minAge: category.minAge,
          maxAge: category.maxAge,
          displayOrder: category.displayOrder,
        },
        select: { id: true },
      });
      await tx.weightClass.createMany({
        data: category.weightClasses.map((w) => ({
          eventId: targetEventId,
          ageCategoryId: created.id,
          sex: w.sex,
          name: w.name,
          minKg: w.minKg,
          maxKg: w.maxKg,
          displayOrder: w.displayOrder,
        })),
      });
      weightClasses += category.weightClasses.length;
    }

    const result = { ageCategories: source.length, weightClasses };
    await recordAdminAudit(tx, {
      adminUserId,
      action: "event.copy_structure",
      entityType: "Event",
      entityId: targetEventId,
      after: toAuditJson({ sourceEventId, ...result }),
    });
    return result;
  });
}
