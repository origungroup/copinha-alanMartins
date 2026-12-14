"use server";

import { refresh } from "next/cache";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/config/legal";
import { adminPasswordResetSchema, adminUserCreateSchema } from "@/lib/validation/admin";
import { adminAthleteUpdateSchema } from "@/lib/validation/athlete";
import { requireAdmin } from "@/server/auth/require-admin";
import { adminAthleteRepository } from "@/server/repositories/athlete-admin-repository";
import {
  createAdminUser,
  EmailTakenError,
  resetAdminPassword,
  setAdminUserActive,
} from "@/server/repositories/admin-user-repository";
import { adminUpdateAthlete, CpfAlreadyRegisteredError } from "@/server/services/athlete-service";
import { athleteDataProblemErrors, zodFieldErrors, type ActionResult } from "@/server/actions/action-result";

// -----------------------------------------------------------------------------
// Atletas
// -----------------------------------------------------------------------------

export async function adminUpdateAthleteAction(
  athleteId: unknown,
  input: unknown,
): Promise<ActionResult & { weightCleared?: boolean }> {
  const admin = await requireAdmin();
  if (typeof athleteId !== "string") return { ok: false, error: "Atleta inválido." };
  const parsed = adminAthleteUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Corrija os campos destacados.", fieldErrors: zodFieldErrors(parsed.error) };
  }

  let result;
  try {
    result = await adminUpdateAthlete(adminAthleteRepository, athleteId, parsed.data, admin.id, {
      termsVersion: TERMS_VERSION,
      privacyVersion: PRIVACY_VERSION,
    });
  } catch (error) {
    if (error instanceof CpfAlreadyRegisteredError) {
      return { ok: false, fieldErrors: { cpf: "Este CPF já pertence a outro atleta." } };
    }
    throw error;
  }

  if (!result.ok) {
    switch (result.reason) {
      case "NOT_FOUND":
        return { ok: false, error: "Atleta não encontrado." };
      case "CPF_TAKEN":
        return { ok: false, fieldErrors: { cpf: "Este CPF já pertence a outro atleta." } };
      default:
        return { ok: false, fieldErrors: athleteDataProblemErrors(result.reason) };
    }
  }
  refresh();
  return { ok: true, weightCleared: result.weightCleared };
}

// -----------------------------------------------------------------------------
// Usuários administradores
// -----------------------------------------------------------------------------

export async function createAdminUserAction(input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  const parsed = adminUserCreateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) };
  try {
    await createAdminUser(parsed.data, admin.id);
  } catch (error) {
    if (error instanceof EmailTakenError) return { ok: false, fieldErrors: { email: "E-mail já cadastrado." } };
    throw error;
  }
  refresh();
  return { ok: true };
}

export async function setAdminUserActiveAction(userId: unknown, active: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (typeof userId !== "string" || typeof active !== "boolean") return { ok: false, error: "Dados inválidos." };
  if (userId === admin.id && !active) {
    return { ok: false, error: "Você não pode desativar o seu próprio acesso." };
  }
  await setAdminUserActive(userId, active, admin.id);
  refresh();
  return { ok: true };
}

export async function resetAdminPasswordAction(userId: unknown, input: unknown): Promise<ActionResult> {
  const admin = await requireAdmin();
  if (typeof userId !== "string") return { ok: false, error: "Usuário inválido." };
  const parsed = adminPasswordResetSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) };
  await resetAdminPassword(userId, parsed.data.password, admin.id);
  return { ok: true };
}
