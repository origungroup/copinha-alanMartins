"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/config/legal";
import {
  athleteIdentificationSchema,
  athleteProfileUpdateSchema,
  athleteRegistrationSchema,
} from "@/lib/validation/athlete";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { endAthleteSession, getAthleteSessionId, startAthleteSession } from "@/server/auth/athlete-session";
import { getClientIp } from "@/server/http/client-ip";
import { athleteRepository } from "@/server/repositories/athlete-repository";
import { hashIdentifier } from "@/server/security/hash";
import { enforceRateLimits } from "@/server/security/rate-limiter";
import { identifyAthlete, registerAthlete, updateAthleteProfile } from "@/server/services/athlete-service";
import { RATE_LIMITS } from "@/server/services/rate-limit";
import {
  athleteDataProblemErrors,
  formatRetryAfter,
  SESSION_EXPIRED_MESSAGE,
  zodFieldErrors,
  type ActionResult,
} from "@/server/actions/action-result";

const LEGAL = { termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION };

const GENERIC_IDENTIFY_ERROR =
  "Não foi possível identificar o atleta. Confira o CPF e a data de nascimento ou faça seu cadastro.";

// -----------------------------------------------------------------------------
// Identificação (CPF + data de nascimento)
// -----------------------------------------------------------------------------

export async function identifyAthleteAction(input: unknown, redirectTo: unknown): Promise<ActionResult> {
  const parsed = athleteIdentificationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) };

  const { cpf, birthDate } = parsed.data;
  const ip = await getClientIp();
  const limit = await enforceRateLimits([
    { key: `identify:ip:${hashIdentifier("ip", ip)}`, rule: RATE_LIMITS.identifyByIp },
    { key: `identify:cpf:${hashIdentifier("cpf", cpf)}`, rule: RATE_LIMITS.identifyByCpf },
  ]);
  if (!limit.allowed) {
    return {
      ok: false,
      error: `Muitas tentativas. Aguarde ${formatRetryAfter(limit.retryAfterSeconds)} e tente novamente.`,
    };
  }

  const athleteId = await identifyAthlete(athleteRepository, cpf, birthDate);
  if (!athleteId) return { ok: false, error: GENERIC_IDENTIFY_ERROR };

  await startAthleteSession(athleteId);
  redirect(safeRedirectPath(redirectTo, "/meus-dados"));
}

export async function signOutAthleteAction(): Promise<void> {
  await endAthleteSession();
  redirect("/meus-dados");
}

// -----------------------------------------------------------------------------
// Cadastro
// -----------------------------------------------------------------------------

export async function registerAthleteAction(input: unknown, next: unknown): Promise<ActionResult<"CPF_TAKEN">> {
  const parsed = athleteRegistrationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Corrija os campos destacados.", fieldErrors: zodFieldErrors(parsed.error) };
  }

  const ip = await getClientIp();
  const limit = await enforceRateLimits([
    { key: `register:ip:${hashIdentifier("ip", ip)}`, rule: RATE_LIMITS.registerByIp },
  ]);
  if (!limit.allowed) {
    return {
      ok: false,
      error: `Muitas tentativas. Aguarde ${formatRetryAfter(limit.retryAfterSeconds)} e tente novamente.`,
    };
  }

  const result = await registerAthlete(athleteRepository, parsed.data, LEGAL);
  if (!result.ok) {
    if (result.reason === "CPF_TAKEN") {
      return { ok: false, code: "CPF_TAKEN", fieldErrors: { cpf: "Este CPF já possui cadastro." } };
    }
    return { ok: false, fieldErrors: athleteDataProblemErrors(result.reason) };
  }

  await startAthleteSession(result.athleteId);
  // Vindo de uma inscrição, volta para o evento; senão, vai para Meus dados.
  redirect(safeRedirectPath(next, "/meus-dados?cadastro=ok"));
}

// -----------------------------------------------------------------------------
// Meus dados
// -----------------------------------------------------------------------------

export async function updateProfileAction(input: unknown): Promise<ActionResult & { weightCleared?: boolean }> {
  const athleteId = await getAthleteSessionId();
  if (!athleteId) return { ok: false, error: SESSION_EXPIRED_MESSAGE };

  const parsed = athleteProfileUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Corrija os campos destacados.", fieldErrors: zodFieldErrors(parsed.error) };
  }

  const result = await updateAthleteProfile(athleteRepository, athleteId, parsed.data, LEGAL);
  if (!result.ok) {
    switch (result.reason) {
      case "NOT_FOUND":
        await endAthleteSession();
        return { ok: false, error: SESSION_EXPIRED_MESSAGE };
      case "INVALID_WEIGHT_CLASS":
        return { ok: false, fieldErrors: { weightClassId: "Peso inválido para a sua categoria." } };
      default:
        return { ok: false, fieldErrors: athleteDataProblemErrors(result.reason) };
    }
  }

  // Recarrega a rota atual para exibir os dados atualizados.
  refresh();
  return { ok: true, weightCleared: result.weightCleared };
}
