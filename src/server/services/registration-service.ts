/**
 * Regras de negócio da inscrição em competição (seção 5.3 / regras 1–5).
 * Dependências injetadas: testável sem banco.
 */
import type { EventRegistrationData } from "@/lib/validation/athlete";
import { suggestAgeCategory } from "@/server/services/age-category";
import {
  buildProfileChange,
  validateAthleteData,
  type AthleteDataProblem,
  type AthleteServiceDeps,
  type EventWeightStructure,
  type LegalVersions,
  type ProfileChange,
} from "@/server/services/athlete-service";
import { filterCompatibleWeightClasses, type SexValue } from "@/server/services/weight-class";

export type EventStatusValue = "DRAFT" | "PUBLISHED" | "REGISTRATION_CLOSED" | "FINISHED" | "INACTIVE";

export interface RegistrationWindow {
  status: EventStatusValue;
  registrationsEnabled: boolean;
  registrationOpensAt: Date;
  registrationClosesAt: Date;
}

export interface RegistrationEvent extends RegistrationWindow {
  id: string;
  name: string;
  eventDate: Date;
  priceCents: number;
  offersAbsolute: boolean;
  absolutePriceCents: number | null;
  structure: EventWeightStructure;
}

// -----------------------------------------------------------------------------
// Regra 3 — quando a inscrição é permitida
// -----------------------------------------------------------------------------

export type RegistrationClosedReason = "NOT_PUBLISHED" | "DISABLED" | "NOT_OPEN_YET" | "CLOSED";
export type RegistrationAvailability = { open: true } | { open: false; reason: RegistrationClosedReason };

export function getRegistrationAvailability(event: RegistrationWindow, now: Date): RegistrationAvailability {
  if (event.status === "REGISTRATION_CLOSED" || event.status === "FINISHED") return { open: false, reason: "CLOSED" };
  if (event.status !== "PUBLISHED") return { open: false, reason: "NOT_PUBLISHED" };
  if (now.getTime() > event.registrationClosesAt.getTime()) return { open: false, reason: "CLOSED" };
  if (!event.registrationsEnabled) return { open: false, reason: "DISABLED" };
  if (now.getTime() < event.registrationOpensAt.getTime()) return { open: false, reason: "NOT_OPEN_YET" };
  return { open: true };
}

/** Evento publicado com prazo vencido deve ser marcado como REGISTRATION_CLOSED. */
export function shouldAutoClose(event: Pick<RegistrationWindow, "status" | "registrationClosesAt">, now: Date): boolean {
  return event.status === "PUBLISHED" && now.getTime() > event.registrationClosesAt.getTime();
}

// -----------------------------------------------------------------------------
// Valor, categoria e vencimento
// -----------------------------------------------------------------------------

export function calculateRegistrationAmount(
  event: Pick<RegistrationEvent, "priceCents" | "offersAbsolute" | "absolutePriceCents">,
  absolute: boolean,
): number {
  const absolutePrice = absolute && event.offersAbsolute ? (event.absolutePriceCents ?? 0) : 0;
  return event.priceCents + absolutePrice;
}

/** Categoria de idade (regra 1) e faixas de peso compatíveis (regra 2) para o atleta no evento. */
export function resolveRegistrationCategory(structure: EventWeightStructure, birthDate: Date, sex: SexValue) {
  const ageCategory = suggestAgeCategory(birthDate, structure.eventDate, structure.ageCategories);
  const weightClasses = ageCategory
    ? filterCompatibleWeightClasses(structure.weightClasses, sex, ageCategory.id)
    : [];
  return { ageCategory, weightClasses };
}

export const PAYMENT_DUE_HOURS = 72;

/** Vencimento do pagamento: 72h, sem passar do fim do prazo de inscrição. */
export function calculatePaymentDueDate(registrationClosesAt: Date, now: Date): Date {
  const due = now.getTime() + PAYMENT_DUE_HOURS * 60 * 60 * 1000;
  return new Date(Math.min(due, registrationClosesAt.getTime()));
}

// -----------------------------------------------------------------------------
// Criação da inscrição
// -----------------------------------------------------------------------------

export class AlreadyRegisteredError extends Error {
  constructor() {
    super("Atleta já inscrito neste evento.");
    this.name = "AlreadyRegisteredError";
  }
}

export class RegistrationClosedError extends Error {
  constructor() {
    super("Inscrições encerradas.");
    this.name = "RegistrationClosedError";
  }
}

export interface PersistRegistrationCommand {
  eventId: string;
  athleteId: string;
  /** Atualização do cadastro (dados alterados na inscrição + peso escolhido). */
  profile: ProfileChange;
  division: { sex: SexValue; beltId: string; ageCategoryId: string; weightClassId: string };
  snapshot: {
    athleteName: string;
    athleteSex: SexValue;
    beltName: string;
    ageCategoryName: string;
    weightClassName: string;
    team: string;
  };
  absolute: boolean;
  amountCents: number;
  paymentExpiresAt: Date;
  now: Date;
}

export interface RegistrationDeps extends Pick<AthleteServiceDeps, "findBeltById" | "findAthleteForEdit"> {
  findRegistrationEvent(eventId: string): Promise<RegistrationEvent | null>;
  findExistingRegistration(eventId: string, athleteId: string): Promise<{ registrationNumber: number } | null>;
  /**
   * Grava tudo em uma transação: revalida o prazo com o evento bloqueado, gera o número
   * sequencial, cria divisão/inscrição/pagamento e atualiza o cadastro.
   * Lança `AlreadyRegisteredError` ou `RegistrationClosedError` em condições de corrida.
   */
  persistRegistration(command: PersistRegistrationCommand): Promise<{ registrationNumber: number }>;
}

export type CreateRegistrationResult =
  | { ok: true; registrationNumber: number }
  | {
      ok: false;
      reason:
        | "EVENT_NOT_FOUND"
        | "ATHLETE_NOT_FOUND"
        | "REGISTRATION_CLOSED"
        | "ALREADY_REGISTERED"
        | "NO_AGE_CATEGORY"
        | "INVALID_WEIGHT_CLASS"
        | "ABSOLUTE_NOT_OFFERED"
        | AthleteDataProblem;
    };

export async function createEventRegistration(
  deps: RegistrationDeps,
  params: { eventId: string; athleteId: string; input: EventRegistrationData },
  legal: LegalVersions,
  now: Date = new Date(),
): Promise<CreateRegistrationResult> {
  const { eventId, athleteId, input } = params;

  const event = await deps.findRegistrationEvent(eventId);
  if (!event) return { ok: false, reason: "EVENT_NOT_FOUND" };
  if (!getRegistrationAvailability(event, now).open) return { ok: false, reason: "REGISTRATION_CLOSED" };

  const athlete = await deps.findAthleteForEdit(athleteId);
  if (!athlete) return { ok: false, reason: "ATHLETE_NOT_FOUND" };

  if (await deps.findExistingRegistration(eventId, athleteId)) return { ok: false, reason: "ALREADY_REGISTERED" };

  const { weightClassId, absolute, ...data } = input;
  const validation = await validateAthleteData(deps, athlete.cpf, data, now);
  if (!validation.ok) return validation;

  if (absolute && !event.offersAbsolute) return { ok: false, reason: "ABSOLUTE_NOT_OFFERED" };

  const { ageCategory, weightClasses } = resolveRegistrationCategory(event.structure, data.birthDate, data.sex);
  if (!ageCategory) return { ok: false, reason: "NO_AGE_CATEGORY" };
  const weightClass = weightClasses.find((w) => w.id === weightClassId);
  if (!weightClass) return { ok: false, reason: "INVALID_WEIGHT_CLASS" };

  // O peso escolhido na inscrição passa a ser o peso do cadastro.
  const profile = buildProfileChange(athlete, data, weightClass.id, legal);

  try {
    const { registrationNumber } = await deps.persistRegistration({
      eventId,
      athleteId,
      profile,
      division: { sex: data.sex, beltId: data.beltId, ageCategoryId: ageCategory.id, weightClassId: weightClass.id },
      snapshot: {
        athleteName: data.fullName,
        athleteSex: data.sex,
        beltName: validation.belt.name,
        ageCategoryName: ageCategory.name,
        weightClassName: weightClass.name,
        team: data.team,
      },
      absolute,
      amountCents: calculateRegistrationAmount(event, absolute),
      paymentExpiresAt: calculatePaymentDueDate(event.registrationClosesAt, now),
      now,
    });
    return { ok: true, registrationNumber };
  } catch (error) {
    if (error instanceof AlreadyRegisteredError) return { ok: false, reason: "ALREADY_REGISTERED" };
    if (error instanceof RegistrationClosedError) return { ok: false, reason: "REGISTRATION_CLOSED" };
    throw error;
  }
}
