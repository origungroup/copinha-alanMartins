import { z } from "zod";
import { isValidCpf, normalizeCpf } from "@/lib/cpf";
import { isValidPhone, normalizePhone } from "@/lib/phone";
import { isBrazilianState } from "@/lib/brazil";

/** Schemas Zod reutilizados no cliente e no servidor. */

export const cpfSchema = z
  .string()
  .trim()
  .min(1, "Informe o CPF.")
  .refine(isValidCpf, "CPF inválido.")
  .transform(normalizeCpf);

export const phoneSchema = z
  .string()
  .trim()
  .min(1, "Informe o telefone.")
  .refine(isValidPhone, "Telefone inválido. Use DDD + número.")
  .transform(normalizePhone);

export const stateSchema = z
  .string()
  .refine(isBrazilianState, "Selecione um estado.");

export const sexSchema = z.enum(["MASCULINO", "FEMININO"], { error: "Selecione o sexo." });

/** Data no formato do input type="date" (AAAA-MM-DD) convertida para meia-noite UTC. */
export const dateOnlySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")
  .transform((value) => new Date(`${value}T00:00:00.000Z`))
  .refine((date) => !Number.isNaN(date.getTime()), "Data inválida.");
