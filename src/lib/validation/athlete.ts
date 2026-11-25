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
// Cadastro (5.1)
// -----------------------------------------------------------------------------

export const athleteRegistrationSchema = z
  .object({
    cpf: cpfSchema,
    fullName: fullNameSchema,
    email: z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido.")),
    phone: phoneSchema,
    city: requiredText("Informe a cidade.", 80),
    state: stateSchema,
    birthDate: birthDateSchema,
    sex: sexSchema,
    team: requiredText("Informe a academia/equipe.", 80),
    beltId: z.string().min(1, "Selecione a faixa."),
    acceptTerms: z.boolean().refine((value) => value, "É necessário aceitar os termos para continuar."),
    guardianName: z.string().trim().max(120, "Nome muito longo."),
    guardianCpf: z.string().trim(),
  })
  .superRefine((data, ctx) => {
    if (!isMinor(data.birthDate, new Date())) return;

    if (data.guardianName.split(/\s+/).filter(Boolean).length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["guardianName"],
        message: "Informe o nome completo do responsável legal.",
      });
    }
    if (!isValidCpf(data.guardianCpf)) {
      ctx.addIssue({ code: "custom", path: ["guardianCpf"], message: "CPF do responsável inválido." });
    } else if (normalizeCpf(data.guardianCpf) === data.cpf) {
      ctx.addIssue({
        code: "custom",
        path: ["guardianCpf"],
        message: "O CPF do responsável deve ser diferente do CPF do atleta.",
      });
    }
  })
  .transform(({ guardianName, guardianCpf, acceptTerms: _acceptTerms, ...data }) => {
    const minor = isMinor(data.birthDate, new Date());
    return {
      ...data,
      guardianName: minor ? guardianName : null,
      guardianCpf: minor ? normalizeCpf(guardianCpf) : null,
    };
  });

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
// Meus dados — campos que o próprio atleta pode editar (5.2)
// -----------------------------------------------------------------------------

export const athleteSelfUpdateSchema = z.object({
  fullName: fullNameSchema,
  beltId: z.string().min(1, "Selecione a faixa."),
  /** Nulo quando o atleta ainda não tem peso (definido na primeira inscrição). */
  weightClassId: z.string().min(1).nullable(),
});

export type AthleteSelfUpdateInput = z.input<typeof athleteSelfUpdateSchema>;
export type AthleteSelfUpdateData = z.output<typeof athleteSelfUpdateSchema>;
