/**
 * Regras de negócio do atleta: cadastro, identificação e edição dos próprios dados.
 * O acesso a dados é injetado (`AthleteServiceDeps`), o que permite testar sem banco.
 */
import type { AthleteRegistrationData, AthleteSelfUpdateData } from "@/lib/validation/athlete";
import { getExactAge, isSameDateOnly, suggestAgeCategory } from "@/server/services/age-category";
import { isBeltAllowedForAge, type BeltAudienceValue } from "@/server/services/belt-rules";
import { filterCompatibleWeightClasses, type SexValue } from "@/server/services/weight-class";

// -----------------------------------------------------------------------------
// Contratos de dados
// -----------------------------------------------------------------------------

export interface BeltRecord {
  id: string;
  name: string;
  audience: BeltAudienceValue;
  active: boolean;
}

export interface AthleteIdentity {
  id: string;
  birthDate: Date;
}

export interface AthleteEditableRecord {
  id: string;
  fullName: string;
  beltId: string;
  birthDate: Date;
  sex: SexValue;
  currentWeightClassId: string | null;
  /** Evento ao qual a faixa de peso atual pertence. */
  currentWeightClassEventId: string | null;
}

export interface EventWeightStructure {
  eventId: string;
  eventName: string;
  eventDate: Date;
  ageCategories: Array<{ id: string; name: string; minAge: number; maxAge: number; displayOrder: number }>;
  weightClasses: Array<{
    id: string;
    name: string;
    sex: SexValue;
    ageCategoryId: string;
    minKg: number | null;
    maxKg: number | null;
    displayOrder: number;
  }>;
}

export interface ConsentData {
  termsVersion: string;
  privacyVersion: string;
  guardianName: string | null;
  guardianCpf: string | null;
}

export type NewAthleteData = Omit<AthleteRegistrationData, "guardianName" | "guardianCpf">;

export interface AthleteOwnDataChange {
  fullName: string;
  beltId: string;
  currentWeightClassId: string | null;
}

export class CpfAlreadyRegisteredError extends Error {
  constructor() {
    super("CPF já cadastrado.");
    this.name = "CpfAlreadyRegisteredError";
  }
}

export interface AthleteServiceDeps {
  findAthleteIdentityByCpf(cpf: string): Promise<AthleteIdentity | null>;
  findBeltById(id: string): Promise<BeltRecord | null>;
  /** Deve lançar `CpfAlreadyRegisteredError` em conflito de CPF (corrida entre requisições). */
  createAthlete(data: NewAthleteData, consent: ConsentData): Promise<{ id: string }>;
  findAthleteForEdit(id: string): Promise<AthleteEditableRecord | null>;
  findEventWeightStructure(eventId: string): Promise<EventWeightStructure | null>;
  /** Persiste a alteração e registra a auditoria (antes/depois) na mesma transação. */
  updateAthleteOwnData(
    id: string,
    before: AthleteOwnDataChange,
    after: AthleteOwnDataChange,
  ): Promise<void>;
}

// -----------------------------------------------------------------------------
// Cadastro
// -----------------------------------------------------------------------------

export type RegisterAthleteResult =
  | { ok: true; athleteId: string }
  | { ok: false; reason: "CPF_TAKEN" | "INVALID_BELT" };

export async function registerAthlete(
  deps: AthleteServiceDeps,
  data: AthleteRegistrationData,
  legal: { termsVersion: string; privacyVersion: string },
  now: Date = new Date(),
): Promise<RegisterAthleteResult> {
  const belt = await deps.findBeltById(data.beltId);
  if (!belt || !belt.active || !isBeltAllowedForAge(belt.audience, getExactAge(data.birthDate, now))) {
    return { ok: false, reason: "INVALID_BELT" };
  }

  if (await deps.findAthleteIdentityByCpf(data.cpf)) {
    return { ok: false, reason: "CPF_TAKEN" };
  }

  const { guardianName, guardianCpf, ...athlete } = data;
  try {
    const created = await deps.createAthlete(athlete, {
      termsVersion: legal.termsVersion,
      privacyVersion: legal.privacyVersion,
      guardianName,
      guardianCpf,
    });
    return { ok: true, athleteId: created.id };
  } catch (error) {
    if (error instanceof CpfAlreadyRegisteredError) return { ok: false, reason: "CPF_TAKEN" };
    throw error;
  }
}

// -----------------------------------------------------------------------------
// Identificação
// -----------------------------------------------------------------------------

/**
 * Retorna o id do atleta somente se CPF e data de nascimento conferem.
 * O chamador deve exibir a mesma mensagem genérica para "não existe" e "não confere".
 */
export async function identifyAthlete(
  deps: Pick<AthleteServiceDeps, "findAthleteIdentityByCpf">,
  cpf: string,
  birthDate: Date,
): Promise<string | null> {
  const athlete = await deps.findAthleteIdentityByCpf(cpf);
  if (!athlete || !isSameDateOnly(athlete.birthDate, birthDate)) return null;
  return athlete.id;
}

// -----------------------------------------------------------------------------
// Peso (faixa de peso) editável em "Meus dados"
// -----------------------------------------------------------------------------

export interface WeightClassOptions {
  eventName: string;
  options: Array<{ id: string; name: string }>;
}

/**
 * Faixas de peso que o atleta pode escolher em "Meus dados": as compatíveis
 * (sexo + categoria de idade) do mesmo evento da faixa atual.
 * Retorna `null` se o atleta ainda não tem peso (será definido na primeira inscrição).
 */
export async function getWeightClassOptions(
  deps: Pick<AthleteServiceDeps, "findEventWeightStructure">,
  athlete: Pick<AthleteEditableRecord, "birthDate" | "sex" | "currentWeightClassEventId">,
): Promise<WeightClassOptions | null> {
  if (!athlete.currentWeightClassEventId) return null;
  const structure = await deps.findEventWeightStructure(athlete.currentWeightClassEventId);
  if (!structure) return null;

  const ageCategory = suggestAgeCategory(athlete.birthDate, structure.eventDate, structure.ageCategories);
  const options = ageCategory
    ? filterCompatibleWeightClasses(structure.weightClasses, athlete.sex, ageCategory.id)
    : [];
  return { eventName: structure.eventName, options: options.map(({ id, name }) => ({ id, name })) };
}

// -----------------------------------------------------------------------------
// Edição dos próprios dados (nome, faixa, peso)
// -----------------------------------------------------------------------------

export type UpdateOwnDataResult =
  | { ok: true }
  | { ok: false; reason: "NOT_FOUND" | "INVALID_BELT" | "INVALID_WEIGHT_CLASS" };

/**
 * Atualiza nome, faixa e peso do cadastro. NÃO altera inscrições existentes:
 * elas guardam um snapshot (regra de negócio 5).
 */
export async function updateAthleteOwnData(
  deps: AthleteServiceDeps,
  athleteId: string,
  input: AthleteSelfUpdateData,
  now: Date = new Date(),
): Promise<UpdateOwnDataResult> {
  const athlete = await deps.findAthleteForEdit(athleteId);
  if (!athlete) return { ok: false, reason: "NOT_FOUND" };

  if (input.beltId !== athlete.beltId) {
    const belt = await deps.findBeltById(input.beltId);
    if (!belt || !belt.active || !isBeltAllowedForAge(belt.audience, getExactAge(athlete.birthDate, now))) {
      return { ok: false, reason: "INVALID_BELT" };
    }
  }

  if (input.weightClassId !== athlete.currentWeightClassId) {
    const options = await getWeightClassOptions(deps, athlete);
    const allowed = input.weightClassId !== null && options?.options.some((o) => o.id === input.weightClassId);
    if (!allowed) return { ok: false, reason: "INVALID_WEIGHT_CLASS" };
  }

  const before: AthleteOwnDataChange = {
    fullName: athlete.fullName,
    beltId: athlete.beltId,
    currentWeightClassId: athlete.currentWeightClassId,
  };
  const after: AthleteOwnDataChange = {
    fullName: input.fullName,
    beltId: input.beltId,
    currentWeightClassId: input.weightClassId,
  };

  const changed =
    before.fullName !== after.fullName ||
    before.beltId !== after.beltId ||
    before.currentWeightClassId !== after.currentWeightClassId;
  if (changed) await deps.updateAthleteOwnData(athleteId, before, after);

  return { ok: true };
}
