import "server-only";
import { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import type { EventFormData } from "@/lib/validation/admin";
import { recordAdminAudit, toAuditJson } from "@/server/repositories/audit-repository";
import {
  nextStatusFor,
  statusAfterDeadlineChange,
  type EventAdminAction,
} from "@/server/services/event-admin-service";

export class SlugTakenError extends Error {
  constructor() {
    super("Endereço já usado por outro evento.");
    this.name = "SlugTakenError";
  }
}

const ACTIVE_REGISTRATIONS = { where: { status: { not: "CANCELLED" as const } } };

export function listAdminEvents() {
  return db.event.findMany({
    orderBy: { eventDate: "desc" },
    select: {
      id: true,
      name: true,
      slug: true,
      eventDate: true,
      location: true,
      status: true,
      registrationsEnabled: true,
      registrationClosesAt: true,
      _count: { select: { registrations: ACTIVE_REGISTRATIONS, ageCategories: true } },
    },
  });
}

export type AdminEventListItem = Awaited<ReturnType<typeof listAdminEvents>>[number];

export async function getAdminEvent(id: string) {
  const event = await db.event.findUnique({
    where: { id },
    include: {
      _count: { select: { registrations: ACTIVE_REGISTRATIONS, ageCategories: true, weightClasses: true } },
    },
  });
  return event;
}

export type AdminEvent = NonNullable<Awaited<ReturnType<typeof getAdminEvent>>>;

function eventData(data: EventFormData) {
  return {
    name: data.name,
    slug: data.slug,
    location: data.location,
    eventDate: data.eventDate,
    registrationOpensAt: data.registrationOpensAt,
    registrationClosesAt: data.registrationClosesAt,
    priceCents: data.priceCents,
    offersAbsolute: data.offersAbsolute,
    absolutePriceCents: data.absolutePriceCents,
    pixKey: data.pixKey,
    pixMerchantName: data.pixMerchantName,
    pixMerchantCity: data.pixMerchantCity,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export async function createEvent(data: EventFormData, adminUserId: string): Promise<{ id: string }> {
  try {
    return await db.$transaction(async (tx) => {
      const event = await tx.event.create({ data: { ...eventData(data), status: "DRAFT" }, select: { id: true } });
      await recordAdminAudit(tx, {
        adminUserId,
        action: "event.create",
        entityType: "Event",
        entityId: event.id,
        after: toAuditJson(eventData(data)),
      });
      return event;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new SlugTakenError();
    throw error;
  }
}

export async function updateEvent(id: string, data: EventFormData, adminUserId: string, now: Date): Promise<void> {
  try {
    await db.$transaction(async (tx) => {
      const before = await tx.event.findUniqueOrThrow({ where: { id } });
      const status = statusAfterDeadlineChange(before.status, data.registrationClosesAt, now);
      // O endereço público só pode mudar enquanto o evento é rascunho (evita links quebrados).
      const slug = before.status === "DRAFT" ? data.slug : before.slug;
      const after = await tx.event.update({ where: { id }, data: { ...eventData(data), slug, status } });
      await recordAdminAudit(tx, {
        adminUserId,
        action: "event.update",
        entityType: "Event",
        entityId: id,
        before: toAuditJson(before),
        after: toAuditJson(after),
      });
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new SlugTakenError();
    throw error;
  }
}

export async function applyEventAction(id: string, action: EventAdminAction, adminUserId: string): Promise<void> {
  await db.$transaction(async (tx) => {
    const before = await tx.event.findUniqueOrThrow({
      where: { id },
      select: { status: true, registrationsEnabled: true },
    });

    if (action === "delete") {
      await tx.event.delete({ where: { id } });
    } else {
      const registrationsEnabled =
        action === "enableRegistrations" || action === "publish"
          ? true
          : action === "disableRegistrations" || action === "unpublish" || action === "finish"
            ? false
            : before.registrationsEnabled;
      await tx.event.update({
        where: { id },
        data: { status: nextStatusFor(action, before.status), registrationsEnabled },
      });
    }

    await recordAdminAudit(tx, {
      adminUserId,
      action: `event.${action}`,
      entityType: "Event",
      entityId: id,
      before: toAuditJson(before),
    });
  });
}

export async function setNoticeFile(id: string, url: string | null, adminUserId: string): Promise<string | null> {
  return db.$transaction(async (tx) => {
    const before = await tx.event.findUniqueOrThrow({ where: { id }, select: { noticeFileUrl: true } });
    await tx.event.update({ where: { id }, data: { noticeFileUrl: url } });
    await recordAdminAudit(tx, {
      adminUserId,
      action: url ? "event.notice_upload" : "event.notice_remove",
      entityType: "Event",
      entityId: id,
      before: toAuditJson(before),
      after: toAuditJson({ noticeFileUrl: url }),
    });
    return before.noticeFileUrl;
  });
}
