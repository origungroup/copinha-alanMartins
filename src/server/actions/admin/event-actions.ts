"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { eventFormSchema } from "@/lib/validation/admin";
import { requireAdmin } from "@/server/auth/require-admin";
import {
  applyEventAction,
  createEvent,
  getAdminEvent,
  setNoticeFile,
  SlugTakenError,
  updateEvent,
} from "@/server/repositories/event-admin-repository";
import {
  getAvailableEventActions,
  getPublishBlockers,
  type EventAdminAction,
} from "@/server/services/event-admin-service";
import { getFileStorage, validatePdf } from "@/server/storage/file-storage";
import { zodFieldErrors, type ActionResult } from "@/server/actions/action-result";

const EVENT_ACTIONS: readonly EventAdminAction[] = [
  "publish",
  "unpublish",
  "enableRegistrations",
  "disableRegistrations",
  "finish",
  "inactivate",
  "reactivate",
  "delete",
];

/** Cria (id nulo) ou atualiza um evento. */
export async function saveEventAction(id: unknown, input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = eventFormSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Corrija os campos destacados.", fieldErrors: zodFieldErrors(parsed.error) };
  }

  try {
    if (typeof id === "string") {
      if (!(await getAdminEvent(id))) return { ok: false, error: "Evento não encontrado." };
      await updateEvent(id, parsed.data, admin.id, new Date());
    } else {
      const created = await createEvent(parsed.data, admin.id);
      redirect(`/admin/eventos/${created.id}?criado=1`);
    }
  } catch (error) {
    if (error instanceof SlugTakenError) {
      return { ok: false, fieldErrors: { slug: "Este endereço já é usado por outro evento." } };
    }
    throw error;
  }

  refresh();
  return { ok: true };
}

/** Publicar, despublicar, habilitar/desabilitar inscrições, finalizar, inativar, reativar, excluir. */
export async function eventStatusAction(id: unknown, action: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (typeof id !== "string" || !EVENT_ACTIONS.includes(action as EventAdminAction)) {
    return { ok: false, error: "Ação inválida." };
  }
  const eventAction = action as EventAdminAction;

  const event = await getAdminEvent(id);
  if (!event) return { ok: false, error: "Evento não encontrado." };

  const available = getAvailableEventActions({
    status: event.status,
    registrationsEnabled: event.registrationsEnabled,
    registrationCount: event._count.registrations,
  });
  if (!available.includes(eventAction)) {
    return { ok: false, error: "Esta ação não está disponível no estado atual do evento." };
  }

  if (eventAction === "publish") {
    const blockers = getPublishBlockers({
      ...event,
      ageCategoryCount: event._count.ageCategories,
      weightClassCount: event._count.weightClasses,
    });
    if (blockers.length > 0) {
      return { ok: false, error: `Não é possível publicar: ${blockers.join(" ")}` };
    }
  }

  await applyEventAction(id, eventAction, admin.id);

  if (eventAction === "delete") {
    if (event.noticeFileUrl) await getFileStorage().remove(event.noticeFileUrl);
    redirect("/admin/eventos");
  }
  refresh();
  return { ok: true };
}

/** Upload (ou troca) do edital em PDF. */
export async function uploadNoticeAction(id: unknown, formData: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (typeof id !== "string") return { ok: false, error: "Evento inválido." };
  const event = await getAdminEvent(id);
  if (!event) return { ok: false, error: "Evento não encontrado." };

  const file = formData.get("file");
  if (!(file instanceof File)) return { ok: false, error: "Selecione um arquivo PDF." };
  const data = new Uint8Array(await file.arrayBuffer());
  const validation = validatePdf(data);
  if (!validation.ok) return { ok: false, error: validation.error };

  // Nome aleatório: o arquivo antigo não fica em cache com a URL nova.
  const key = `editais/${event.slug}-${randomBytes(6).toString("hex")}.pdf`;
  const storage = getFileStorage();
  const { url } = await storage.save(key, data, "application/pdf");
  const previous = await setNoticeFile(id, url, admin.id);
  if (previous) await storage.remove(previous);

  refresh();
  return { ok: true };
}

/** Versão para `<form action>` com `useActionState` (funciona mesmo antes do JavaScript carregar). */
export async function uploadNoticeFormAction(
  id: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  return uploadNoticeAction(id, formData);
}

export async function removeNoticeAction(id: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (typeof id !== "string") return { ok: false, error: "Evento inválido." };
  const previous = await setNoticeFile(id, null, admin.id);
  if (previous) await getFileStorage().remove(previous);
  refresh();
  return { ok: true };
}
