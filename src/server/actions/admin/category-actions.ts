"use server";

import { refresh } from "next/cache";
import {
  ageCategoryFormSchema,
  beltFormSchema,
  weightClassFormSchema,
  weightLimitsSchema,
} from "@/lib/validation/admin";
import { requireAdmin } from "@/server/auth/require-admin";
import {
  copyEventStructure,
  deleteAgeCategory,
  deleteWeightClass,
  DuplicateNameError,
  InUseError,
  replaceWeightClasses,
  saveAgeCategory,
  saveBelt,
  saveWeightClass,
} from "@/server/repositories/category-admin-repository";
import { buildWeightClassesFromLimits } from "@/server/services/weight-class";
import { zodFieldErrors, type ActionResult } from "@/server/actions/action-result";

type Sex = "MASCULINO" | "FEMININO";

function asId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 && value.length <= 64 ? value : null;
}

function asSex(value: unknown): Sex | null {
  return value === "MASCULINO" || value === "FEMININO" ? value : null;
}

/** Converte erros esperados do repositório em mensagens para o usuário. */
async function run(fn: () => Promise<unknown>, nameField = "name"): Promise<ActionResult> {
  try {
    await fn();
  } catch (error) {
    if (error instanceof InUseError) return { ok: false, error: error.message };
    if (error instanceof DuplicateNameError) return { ok: false, fieldErrors: { [nameField]: error.message } };
    throw error;
  }
  refresh();
  return { ok: true };
}

// -----------------------------------------------------------------------------
// Faixas
// -----------------------------------------------------------------------------

export async function saveBeltAction(id: unknown, input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = beltFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) };
  return run(() => saveBelt(asId(id), parsed.data, admin.id));
}

// -----------------------------------------------------------------------------
// Categorias de idade
// -----------------------------------------------------------------------------

export async function saveAgeCategoryAction(eventId: unknown, id: unknown, input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const event = asId(eventId);
  if (!event) return { ok: false, error: "Evento inválido." };
  const parsed = ageCategoryFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) };
  return run(() => saveAgeCategory(event, asId(id), parsed.data, admin.id));
}

export async function deleteAgeCategoryAction(eventId: unknown, id: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const event = asId(eventId);
  const category = asId(id);
  if (!event || !category) return { ok: false, error: "Categoria inválida." };
  return run(() => deleteAgeCategory(event, category, admin.id));
}

// -----------------------------------------------------------------------------
// Faixas de peso
// -----------------------------------------------------------------------------

export async function saveWeightClassAction(
  eventId: unknown,
  ageCategoryId: unknown,
  sex: unknown,
  id: unknown,
  input: unknown,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const event = asId(eventId);
  const category = asId(ageCategoryId);
  const sexValue = asSex(sex);
  if (!event || !category || !sexValue) return { ok: false, error: "Dados inválidos." };
  const parsed = weightClassFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) };
  return run(() => saveWeightClass(event, category, sexValue, asId(id), parsed.data, admin.id));
}

export async function deleteWeightClassAction(eventId: unknown, id: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const event = asId(eventId);
  const weightClass = asId(id);
  if (!event || !weightClass) return { ok: false, error: "Faixa de peso inválida." };
  return run(() => deleteWeightClass(event, weightClass, admin.id));
}

/** Gera as faixas de peso de uma categoria/sexo a partir dos limites digitados. */
export async function generateWeightClassesAction(
  eventId: unknown,
  ageCategoryId: unknown,
  sex: unknown,
  input: unknown,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const event = asId(eventId);
  const category = asId(ageCategoryId);
  const sexValue = asSex(sex);
  if (!event || !category || !sexValue) return { ok: false, error: "Dados inválidos." };
  const parsed = weightLimitsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) };
  const generated = buildWeightClassesFromLimits(parsed.data.limits);
  return run(() => replaceWeightClasses(event, category, sexValue, generated, admin.id));
}

// -----------------------------------------------------------------------------
// Copiar estrutura de outro evento
// -----------------------------------------------------------------------------

export async function copyStructureAction(targetEventId: unknown, sourceEventId: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const target = asId(targetEventId);
  const source = asId(sourceEventId);
  if (!target || !source || target === source) return { ok: false, error: "Selecione o evento de origem." };
  return run(() => copyEventStructure(source, target, admin.id));
}
