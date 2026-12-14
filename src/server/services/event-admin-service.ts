/**
 * Regras do ciclo de vida do evento no painel administrativo.
 * Módulo puro: recebe o estado e devolve o que é permitido.
 */
import type { EventStatusValue } from "@/server/services/registration-service";

export interface EventPublishCheck {
  status: EventStatusValue;
  eventDate: Date;
  registrationOpensAt: Date;
  registrationClosesAt: Date;
  priceCents: number;
  offersAbsolute: boolean;
  absolutePriceCents: number | null;
  pixKey: string | null;
  pixMerchantName: string | null;
  pixMerchantCity: string | null;
  ageCategoryCount: number;
  weightClassCount: number;
}

/** O que impede publicar o evento (lista vazia = pode publicar). */
export function getPublishBlockers(event: EventPublishCheck): string[] {
  const blockers: string[] = [];
  if (event.registrationOpensAt >= event.registrationClosesAt) {
    blockers.push("A abertura das inscrições deve ser antes do fechamento.");
  }
  if (event.registrationClosesAt > event.eventDate) {
    blockers.push("O fechamento das inscrições deve ser antes da data do evento.");
  }
  if (event.priceCents <= 0) blockers.push("Informe o valor da inscrição.");
  if (event.offersAbsolute && !(event.absolutePriceCents && event.absolutePriceCents > 0)) {
    blockers.push("Informe o valor do absoluto (ou desmarque a opção de absoluto).");
  }
  if (!event.pixKey || !event.pixMerchantName || !event.pixMerchantCity) {
    blockers.push("Preencha os dados do Pix (chave, nome e cidade do recebedor).");
  }
  if (event.ageCategoryCount === 0) blockers.push("Cadastre ao menos uma categoria de idade.");
  if (event.weightClassCount === 0) blockers.push("Cadastre as faixas de peso das categorias.");
  return blockers;
}

export type EventAdminAction =
  | "publish"
  | "unpublish"
  | "enableRegistrations"
  | "disableRegistrations"
  | "finish"
  | "inactivate"
  | "reactivate"
  | "delete";

export interface EventActionContext {
  status: EventStatusValue;
  registrationsEnabled: boolean;
  /** Inscrições não canceladas. */
  registrationCount: number;
}

/** Ações disponíveis para o evento no estado atual. */
export function getAvailableEventActions(ctx: EventActionContext): EventAdminAction[] {
  const actions: EventAdminAction[] = [];
  switch (ctx.status) {
    case "DRAFT":
      actions.push("publish");
      if (ctx.registrationCount === 0) actions.push("delete");
      break;
    case "PUBLISHED":
      actions.push(ctx.registrationsEnabled ? "disableRegistrations" : "enableRegistrations");
      // Despublicar esconderia inscrições já feitas: só sem inscritos.
      if (ctx.registrationCount === 0) actions.push("unpublish");
      actions.push("finish");
      break;
    case "REGISTRATION_CLOSED":
      actions.push("finish");
      break;
    case "FINISHED":
      actions.push("inactivate");
      break;
    case "INACTIVE":
      actions.push("reactivate");
      break;
  }
  return actions;
}

/** Status resultante de cada ação de mudança de estado. */
export function nextStatusFor(action: EventAdminAction, current: EventStatusValue): EventStatusValue {
  switch (action) {
    case "publish":
      return "PUBLISHED";
    case "unpublish":
      return "DRAFT";
    case "finish":
      return "FINISHED";
    case "inactivate":
      return "INACTIVE";
    case "reactivate":
      return "FINISHED";
    default:
      return current;
  }
}

/**
 * Ao salvar o evento: se as inscrições estavam encerradas por prazo e o admin
 * estendeu o fechamento para o futuro, o evento volta a ficar publicado.
 */
export function statusAfterDeadlineChange(
  status: EventStatusValue,
  registrationClosesAt: Date,
  now: Date,
): EventStatusValue {
  if (status === "REGISTRATION_CLOSED" && registrationClosesAt > now) return "PUBLISHED";
  return status;
}

export const EVENT_STATUS_LABEL: Record<EventStatusValue, string> = {
  DRAFT: "Rascunho",
  PUBLISHED: "Publicado",
  REGISTRATION_CLOSED: "Inscrições encerradas",
  FINISHED: "Finalizado",
  INACTIVE: "Inativo",
};
