import { z } from "zod";
import { localInputToDate } from "@/lib/datetime";
import { parseBrlToCents } from "@/lib/money";
import { SLUG_PATTERN } from "@/lib/slug";
import { parseWeightLimits } from "@/server/services/weight-class";

/** Schemas do painel administrativo (cliente e servidor). */

const text = (message: string, max = 120) => z.string().trim().min(1, message).max(max, "Texto muito longo.");

const localDateTime = (message: string) =>
  z
    .string()
    .trim()
    .min(1, message)
    .transform((value, ctx) => {
      const date = localInputToDate(value);
      if (!date) {
        ctx.addIssue({ code: "custom", message: "Data/hora inválida." });
        return z.NEVER;
      }
      return date;
    });

const moneyRequired = (message: string) =>
  z
    .string()
    .trim()
    .min(1, message)
    .transform((value, ctx) => {
      const cents = parseBrlToCents(value);
      if (cents === null) {
        ctx.addIssue({ code: "custom", message: "Valor inválido. Use o formato 80,00." });
        return z.NEVER;
      }
      return cents;
    });

const moneyOptional = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (!value) return null;
    const cents = parseBrlToCents(value);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Valor inválido. Use o formato 40,00." });
      return z.NEVER;
    }
    return cents;
  });

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .transform((v) => v || null);

// -----------------------------------------------------------------------------
// Evento
// -----------------------------------------------------------------------------

export const eventFormSchema = z
  .object({
    name: text("Informe o nome do evento."),
    slug: z
      .string()
      .trim()
      .min(3, "Mínimo de 3 caracteres.")
      .max(80, "Máximo de 80 caracteres.")
      .regex(SLUG_PATTERN, "Use apenas letras minúsculas, números e hífens."),
    location: text("Informe o local.", 200),
    eventDate: localDateTime("Informe a data do evento."),
    registrationOpensAt: localDateTime("Informe a abertura das inscrições."),
    registrationClosesAt: localDateTime("Informe o fechamento das inscrições."),
    price: moneyRequired("Informe o valor da inscrição."),
    offersAbsolute: z.boolean(),
    absolutePrice: moneyOptional,
    pixKey: optionalText(77),
    // Limites do padrão EMV do Pix (BR Code).
    pixMerchantName: optionalText(25),
    pixMerchantCity: optionalText(15),
  })
  .superRefine((data, ctx) => {
    if (data.registrationOpensAt >= data.registrationClosesAt) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationClosesAt"],
        message: "O fechamento deve ser depois da abertura.",
      });
    }
    if (data.registrationClosesAt > data.eventDate) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationClosesAt"],
        message: "O fechamento deve ser até a data do evento.",
      });
    }
    if (data.offersAbsolute && !(data.absolutePrice && data.absolutePrice > 0)) {
      ctx.addIssue({ code: "custom", path: ["absolutePrice"], message: "Informe o valor do absoluto." });
    }
  })
  .transform(({ price, absolutePrice, ...rest }) => ({
    ...rest,
    priceCents: price,
    absolutePriceCents: rest.offersAbsolute ? absolutePrice : null,
  }));

export type EventFormInput = z.input<typeof eventFormSchema>;
export type EventFormData = z.output<typeof eventFormSchema>;

// -----------------------------------------------------------------------------
// Faixas, categorias de idade e pesos
// -----------------------------------------------------------------------------

const displayOrder = z.coerce
  .number({ error: "Informe a ordem." })
  .int("Use um número inteiro.")
  .min(0, "Mínimo 0.")
  .max(999, "Máximo 999.");

export const beltFormSchema = z.object({
  name: text("Informe o nome da faixa.", 40),
  audience: z.enum(["INFANTIL", "ADULTO", "AMBOS"], { error: "Selecione o público." }),
  displayOrder,
  active: z.boolean(),
});

export type BeltFormInput = z.input<typeof beltFormSchema>;
export type BeltFormData = z.output<typeof beltFormSchema>;

const age = z.coerce
  .number({ error: "Informe a idade." })
  .int("Use um número inteiro.")
  .min(0, "Mínimo 0.")
  .max(120, "Máximo 120.");

export const ageCategoryFormSchema = z
  .object({
    name: text("Informe o nome da categoria.", 60),
    minAge: age,
    maxAge: age,
    displayOrder,
  })
  .refine((d) => d.minAge <= d.maxAge, { path: ["maxAge"], message: "A idade máxima deve ser ≥ mínima." });

export type AgeCategoryFormInput = z.input<typeof ageCategoryFormSchema>;
export type AgeCategoryFormData = z.output<typeof ageCategoryFormSchema>;

const kg = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (!value) return null;
    const n = Number(value.replace(",", "."));
    if (!Number.isFinite(n) || n <= 0 || n > 300) {
      ctx.addIssue({ code: "custom", message: "Peso inválido." });
      return z.NEVER;
    }
    return Math.round(n * 1000) / 1000;
  });

export const weightClassFormSchema = z
  .object({
    name: text("Informe o nome da faixa de peso.", 60),
    minKg: kg,
    maxKg: kg,
    displayOrder,
  })
  .refine((d) => d.minKg === null || d.maxKg === null || d.minKg < d.maxKg, {
    path: ["maxKg"],
    message: "O peso máximo deve ser maior que o mínimo.",
  });

export type WeightClassFormInput = z.input<typeof weightClassFormSchema>;
export type WeightClassFormData = z.output<typeof weightClassFormSchema>;

export const weightLimitsSchema = z.object({
  limits: z
    .string()
    .trim()
    .min(1, "Informe os limites.")
    .transform((value, ctx) => {
      const limits = parseWeightLimits(value);
      if (!limits) {
        ctx.addIssue({ code: "custom", message: "Use números em ordem crescente, ex.: 18, 21, 24, 27." });
        return z.NEVER;
      }
      return limits;
    }),
});

// -----------------------------------------------------------------------------
// Usuários administradores
// -----------------------------------------------------------------------------

export const passwordSchema = z
  .string()
  .min(10, "A senha deve ter pelo menos 10 caracteres.")
  .max(200, "Senha muito longa.");

export const adminUserCreateSchema = z.object({
  name: text("Informe o nome.", 80),
  email: z.string().trim().toLowerCase().pipe(z.email("Informe um e-mail válido.")),
  password: passwordSchema,
});

export type AdminUserCreateInput = z.input<typeof adminUserCreateSchema>;

export const adminPasswordResetSchema = z.object({ password: passwordSchema });
