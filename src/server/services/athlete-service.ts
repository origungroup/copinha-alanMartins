/**
 * Regras de negócio do atleta: cadastro, identificação e edição dos dados.
 * O acesso a dados é injetado (`AthleteServiceDeps`), o que permite testar sem banco.
 */
import type { AthleteData, AthleteProfileUpdateData, AthleteRegistrationData } from "@/lib/validation/athlete";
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

/** Estado atual do atleta usado para validar e auditar alterações. */
export interface AthleteEditableRecord extends AthleteData {
  id: string;
  cpf: string;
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

export interface LegalVersions {
  termsVersion: string;
  privacyVersion: string;
}

export type NewAthleteData = Omit<AthleteRegistrationData, "guardianName" | "guardianCpf">;

/** Campos persistidos no cadastro (sem o responsável, que fica em ConsentRecord). */
export type AthleteProfileFields = Omit<AthleteData, "guardianName" | "guardianCpf"> & {
  currentWeightClassId: string | null;
};

/** Valores auditados (antes/depois). Datas como AAAA-MM-DD. */
export type AuditSnapshot = Record<string, string | null>;

export interface ProfileChange {
  fields: AthleteProfileFields;
  before: AuditSnapshot;
  after: AuditSnapshot;
  changed: boolean;
  /** Novo registro de consentimento quando os dados do responsável mudam. */
  consent: ConsentData | null;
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
  /** Persiste a alteração, o consentimento (se houver) e a auditoria na mesma transação. */
  saveAthleteProfile(id: string, change: ProfileChange): Promise<void>;
}

// -----------------------------------------------------------------------------
// Validações compartilhadas
// -----------------------------------------------------------------------------

export type AthleteDataProblem = "INVALID_BELT" | "INVALID_GUARDIAN";

/** Faixa ativa e compatível com a idade; responsável diferente do próprio atleta. */
export async function validateAthleteData(
  deps: Pick<AthleteServiceDeps, "findBeltById">,
  athleteCpf: string,
  data: Pick<AthleteData, "beltId" | "birthDate" | "guardianCpf">,
  now: Date,
): Promise<{ ok: true; belt: BeltRecord } | { ok: false; reason: AthleteDataProblem }> {
  const belt = await deps.findBeltById(data.beltId);
  if (!belt || !belt.active || !isBeltAllowedForAge(belt.audience, getExactAge(data.birthDate, now))) {
    return { ok: false, reason: "INVALID_BELT" };
  }
  if (data.guardianCpf && data.guardianCpf === athleteCpf) {
    return { ok: false, reason: "INVALID_GUARDIAN" };
  }
  return { ok: true, belt };
}

function toDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function snapshotOf(fields: AthleteProfileFields, guardianName: string | null, guardianCpf: string | null): AuditSnapshot {
  return {
    fullName: fields.fullName,
    email: fields.email,
    phone: fields.phone,
    city: fields.city,
    state: fields.state,
    birthDate: toDateOnly(fields.birthDate),
    sex: fields.sex,
    team: fields.team,
    beltId: fields.beltId,
    currentWeightClassId: fields.currentWeightClassId,
    guardianName,
    // CPF do responsável nunca vai em texto para a auditoria.
    guardianCpf: guardianCpf ? `***${guardianCpf.slice(3, 9)}**` : null,
  };
}

/** Calcula o que muda no cadastro (para persistir e auditar). */
export function buildProfileChange(
  athlete: AthleteEditableRecord,
  data: AthleteData,
  currentWeightClassId: string | null,
  legal: LegalVersions,
): ProfileChange {
  const { guardianName, guardianCpf, ...rest } = data;
  const fields: AthleteProfileFields = { ...rest, currentWeightClassId };
  const beforeFields: AthleteProfileFields = {
    fullName: athlete.fullName,
    email: athlete.email,
    phone: athlete.phone,
    city: athlete.city,
    state: athlete.state,
    birthDate: athlete.birthDate,
    sex: athlete.sex,
    team: athlete.team,
    beltId: athlete.beltId,
    currentWeightClassId: athlete.currentWeightClassId,
  };

  const before = snapshotOf(beforeFields, athlete.guardianName, athlete.guardianCpf);
  const after = snapshotOf(fields, guardianName, guardianCpf);
  const changed = Object.keys(after).some((key) => after[key] !== before[key]);

  const guardianChanged =
    guardianName !== null && (guardianName !== athlete.guardianName || guardianCpf !== athlete.guardianCpf);
  const consent: ConsentData | null = guardianChanged ? { ...legal, guardianName, guardianCpf } : null;

  return { fields, before, after, changed, consent };
}

// -----------------------------------------------------------------------------
// Cadastro
// -----------------------------------------------------------------------------

export type RegisterAthleteResult =
  | { ok: true; athleteId: string }
  | { ok: false; reason: "CPF_TAKEN" | AthleteDataProblem };

export async function registerAthlete(
  deps: AthleteServiceDeps,
  data: AthleteRegistrationData,
  legal: LegalVersions,
  now: Date = new Date(),
): Promise<RegisterAthleteResult> {
  const validation = await validateAthleteData(deps, data.cpf, data, now);
  if (!validation.ok) return validation;

  if (await deps.findAthleteIdentityByCpf(data.cpf)) {
    return { ok: false, reason: "CPF_TAKEN" };
  }

  const { guardianName, guardianCpf, ...athlete } = data;
  try {
    const created = await deps.createAthlete(athlete, { ...legal, guardianName, guardianCpf });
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
 * Faixas de peso compatíveis (sexo + categoria de idade) dentro de um evento.
 * Retorna `null` se não há evento de referência (atleta ainda sem peso).
 */
export async function getWeightClassOptions(
  deps: Pick<AthleteServiceDeps, "findEventWeightStructure">,
  params: { birthDate: Date; sex: SexValue; eventId: string | null },
): Promise<WeightClassOptions | null> {
  if (!params.eventId) return null;
  const structure = await deps.findEventWeightStructure(params.eventId);
  if (!structure) return null;

  const ageCategory = suggestAgeCategory(params.birthDate, structure.eventDate, structure.ageCategories);
  const options = ageCategory
    ? filterCompatibleWeightClasses(structure.weightClasses, params.sex, ageCategory.id)
    : [];
  return { eventName: structure.eventName, options: options.map(({ id, name }) => ({ id, name })) };
}

// -----------------------------------------------------------------------------
// Edição pelo administrador (todos os dados, inclusive CPF)
// -----------------------------------------------------------------------------

export interface AdminAthleteDeps
  extends Pick<AthleteServiceDeps, "findAthleteForEdit" | "findAthleteIdentityByCpf" | "findBeltById" | "findEventWeightStructure"> {
  /** Persiste alteração + consentimento + auditoria (ator ADMIN). `newCpf` nulo = CPF inalterado. */
  saveAdminUpdate(id: string, change: ProfileChange, newCpf: string | null, adminUserId: string): Promise<void>;
}

export type AdminUpdateAthleteResult =
  | { ok: true; weightCleared: boolean }
  | { ok: false; reason: "NOT_FOUND" | "CPF_TAKEN" | AthleteDataProblem };

function maskCpfForAudit(cpf: string): string {
  return `***${cpf.slice(3, 9)}**`;
}

export async function adminUpdateAthlete(
  deps: AdminAthleteDeps,
  athleteId: string,
  input: AthleteData & { cpf: string },
  adminUserId: string,
  legal: LegalVersions,
  now: Date = new Date(),
): Promise<AdminUpdateAthleteResult> {
  const athlete = await deps.findAthleteForEdit(athleteId);
  if (!athlete) return { ok: false, reason: "NOT_FOUND" };

  const { cpf, ...data } = input;
  const validation = await validateAthleteData(deps, cpf, data, now);
  if (!validation.ok) return validation;

  const cpfChanged = cpf !== athlete.cpf;
  if (cpfChanged) {
    const other = await deps.findAthleteIdentityByCpf(cpf);
    if (other && other.id !== athleteId) return { ok: false, reason: "CPF_TAKEN" };
  }

  // Peso atual é mantido se continuar compatível com sexo/idade.
  const options = await getWeightClassOptions(deps, {
    birthDate: data.birthDate,
    sex: data.sex,
    eventId: athlete.currentWeightClassEventId,
  });
  const keepsWeight =
    athlete.currentWeightClassId !== null &&
    (options?.options.some((o) => o.id === athlete.currentWeightClassId) ?? false);
  const weightClassId = keepsWeight ? athlete.currentWeightClassId : null;

  const change = buildProfileChange(athlete, data, weightClassId, legal);
  if (cpfChanged) {
    change.before.cpf = maskCpfForAudit(athlete.cpf);
    change.after.cpf = maskCpfForAudit(cpf);
    change.changed = true;
  }
  if (change.changed) await deps.saveAdminUpdate(athleteId, change, cpfChanged ? cpf : null, adminUserId);

  return { ok: true, weightCleared: athlete.currentWeightClassId !== null && weightClassId === null };
}

// -----------------------------------------------------------------------------
// Edição dos dados em "Meus dados"
// -----------------------------------------------------------------------------

export type UpdateProfileResult =
  | { ok: true; weightCleared: boolean }
  | { ok: false; reason: "NOT_FOUND" | "INVALID_WEIGHT_CLASS" | AthleteDataProblem };

/**
 * Atualiza os dados do cadastro (todos, exceto CPF). NÃO altera inscrições existentes:
 * elas guardam um snapshot (regra de negócio 5).
 *
 * Peso: se a mudança de sexo/data de nascimento tornar a faixa atual incompatível,
 * ela é limpa e será escolhida novamente na próxima inscrição.
 */
export async function updateAthleteProfile(
  deps: AthleteServiceDeps,
  athleteId: string,
  input: AthleteProfileUpdateData,
  legal: LegalVersions,
  now: Date = new Date(),
): Promise<UpdateProfileResult> {
  const athlete = await deps.findAthleteForEdit(athleteId);
  if (!athlete) return { ok: false, reason: "NOT_FOUND" };

  const { weightClassId, ...data } = input;
  const validation = await validateAthleteData(deps, athlete.cpf, data, now);
  if (!validation.ok) return validation;

  const options = await getWeightClassOptions(deps, {
    birthDate: data.birthDate,
    sex: data.sex,
    eventId: athlete.currentWeightClassEventId,
  });
  const isCompatible = (id: string | null) => id !== null && (options?.options.some((o) => o.id === id) ?? false);

  let finalWeightClassId: string | null;
  if (weightClassId === null || weightClassId === athlete.currentWeightClassId) {
    // Sem escolha nova: mantém a atual se ainda for compatível, senão limpa.
    finalWeightClassId = isCompatible(athlete.currentWeightClassId) ? athlete.currentWeightClassId : null;
  } else if (isCompatible(weightClassId)) {
    finalWeightClassId = weightClassId;
  } else {
    return { ok: false, reason: "INVALID_WEIGHT_CLASS" };
  }

  const change = buildProfileChange(athlete, data, finalWeightClassId, legal);
  if (change.changed) await deps.saveAthleteProfile(athleteId, change);

  return { ok: true, weightCleared: athlete.currentWeightClassId !== null && finalWeightClassId === null };
}
