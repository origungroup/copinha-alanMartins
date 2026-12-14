import { z } from "zod";
import { isValidCpf, normalizeCpf } from "@/lib/cpf";
import { getExactAge, isMinor } from "@/server/services/age-category";
import { cpfSchema, dateOnlySchema, phoneSchema, sexSchema, stateSchema } from "@/lib/validation/common";

/** Idade mínima e máxima aceitas no cadastro. */
export const MIN_ATHLETE_AGE = 3;
export const MAX_ATHLETE_AGE = 100;

export const fullNameSchema = z
  .string()
  .trim()
  .min(1, "Informe o nome completo.")
  .max(120, "Nome muito longo.")
  .transform((value) => value.replace(/\s+/g, " "))
  .refine((value) => value.split(" ").length >= 2, "Informe nome e sobrenome.");

export const birthDateSchema = dateOnlySchema.refine((date) => {
  const age = getExactAge(date, new Date());
  return age >= MIN_ATHLETE_AGE && age <= MAX_ATHLETE_AGE;
}, "Data de nascimento inválida.");

const requiredText = (message: string, max = 120) =>
  z.string().trim().min(1, message).max(max, "Texto muito longo.");

// -----------------------------------------------------------------------------
// Campos do atleta compartilhados por cadastro, "Meus dados" e inscrição.
// O CPF fica de fora: só é informado no cadastro e nunca é alterado pelo atleta.
// -----------------------------------------------------------------------------

const athleteDataShape = {
  fullName: fullNameSchema,
  email: z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido.")),
  phone: phoneSchema,
  city: requiredText("Informe a cidade.", 80),
  state: stateSchema,
  birthDate: birthDateSchema,
  sex: sexSchema,
  team: requiredText("Informe a academia/equipe.", 80),
  beltId: z.string().min(1, "Selecione a faixa."),
  guardianName: z.string().trim().max(120, "Nome muito longo."),
  guardianCpf: z.string().trim(),
};

interface GuardianFields {
  birthDate: Date;
  guardianName: string;
  guardianCpf: string;
  cpf?: string;
}

/** Menor de idade exige responsável legal (nome completo + CPF válido, diferente do atleta). */
function refineGuardian(data: GuardianFields, ctx: z.RefinementCtx): void {
  if (!isMinor(data.birthDate, new Date())) return;

  if (data.guardianName.split(/\s+/).filter(Boolean).length < 2) {
    ctx.addIssue({ code: "custom", path: ["guardianName"], message: "Informe o nome completo do responsável legal." });
  }
  if (!isValidCpf(data.guardianCpf)) {
    ctx.addIssue({ code: "custom", path: ["guardianCpf"], message: "CPF do responsável inválido." });
  } else if (data.cpf && normalizeCpf(data.guardianCpf) === data.cpf) {
    ctx.addIssue({
      code: "custom",
      path: ["guardianCpf"],
      message: "O CPF do responsável deve ser diferente do CPF do atleta.",
    });
  }
}

/** Responsável só é mantido para menores; CPF normalizado. */
function normalizeGuardian<T extends GuardianFields>(
  data: T,
): Omit<T, "guardianName" | "guardianCpf"> & { guardianName: string | null; guardianCpf: string | null } {
  const { guardianName, guardianCpf, ...rest } = data;
  const minor = isMinor(data.birthDate, new Date());
  return {
    ...rest,
    guardianName: minor ? guardianName : null,
    guardianCpf: minor ? normalizeCpf(guardianCpf) : null,
  };
}

/** Dados do atleta após validação (formato persistido). */
export interface AthleteData {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  birthDate: Date;
  sex: "MASCULINO" | "FEMININO";
  team: string;
  beltId: string;
  guardianName: string | null;
  guardianCpf: string | null;
}

/** Valores dos campos compartilhados no formulário (antes da validação). */
export type AthleteDataFormValues = z.input<z.ZodObject<typeof athleteDataShape>>;

// -----------------------------------------------------------------------------
// Cadastro (5.1)
// -----------------------------------------------------------------------------

export const athleteRegistrationSchema = z
  .object({
    cpf: cpfSchema,
    ...athleteDataShape,
    acceptTerms: z.boolean().refine((value) => value, "É necessário aceitar os termos para continuar."),
  })
  .superRefine(refineGuardian)
  .transform(({ acceptTerms: _acceptTerms, ...data }) => normalizeGuardian(data));

export type AthleteRegistrationInput = z.input<typeof athleteRegistrationSchema>;
export type AthleteRegistrationData = z.output<typeof athleteRegistrationSchema>;

// -----------------------------------------------------------------------------
// Identificação (CPF + data de nascimento)
// -----------------------------------------------------------------------------

export const athleteIdentificationSchema = z.object({
  cpf: cpfSchema,
  birthDate: dateOnlySchema,
});

export type AthleteIdentificationInput = z.input<typeof athleteIdentificationSchema>;

// -----------------------------------------------------------------------------
// Meus dados — o atleta edita todos os dados, exceto o CPF (5.2)
// -----------------------------------------------------------------------------

export const athleteProfileUpdateSchema = z
  .object({
    ...athleteDataShape,
    /** Nulo quando o atleta ainda não tem peso (definido na primeira inscrição). */
    weightClassId: z.string().min(1).nullable(),
  })
  .superRefine(refineGuardian)
  .transform(normalizeGuardian);

export type AthleteProfileUpdateInput = z.input<typeof athleteProfileUpdateSchema>;
export type AthleteProfileUpdateData = z.output<typeof athleteProfileUpdateSchema>;

// -----------------------------------------------------------------------------
// Admin — edição completa do atleta, incluindo CPF
// -----------------------------------------------------------------------------

export const adminAthleteUpdateSchema = z
  .object({ cpf: cpfSchema, ...athleteDataShape })
  .superRefine(refineGuardian)
  .transform(normalizeGuardian);

export type AdminAthleteUpdateInput = z.input<typeof adminAthleteUpdateSchema>;
export type AdminAthleteUpdateData = z.output<typeof adminAthleteUpdateSchema>;

// -----------------------------------------------------------------------------
// Inscrição em evento (5.3) — dados do atleta (atualizam o cadastro) + peso + absoluto
// -----------------------------------------------------------------------------

export const eventRegistrationSchema = z
  .object({
    ...athleteDataShape,
    weightClassId: z.string().min(1, "Selecione o peso."),
    absolute: z.boolean(),
  })
  .superRefine(refineGuardian)
  .transform(normalizeGuardian);

export type EventRegistrationInput = z.input<typeof eventRegistrationSchema>;
export type EventRegistrationData = z.output<typeof eventRegistrationSchema>;
