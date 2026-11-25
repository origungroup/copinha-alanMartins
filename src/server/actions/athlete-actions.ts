"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/config/legal";
import {
  athleteIdentificationSchema,
  athleteRegistrationSchema,
  athleteSelfUpdateSchema,
} from "@/lib/validation/athlete";
import { endAthleteSession, getAthleteSessionId, startAthleteSession } from "@/server/auth/athlete-session";
import { getClientIp } from "@/server/http/client-ip";
import { athleteRepository } from "@/server/repositories/athlete-repository";
import { hashIdentifier } from "@/server/security/hash";
import { identifyAthlete, registerAthlete, updateAthleteOwnData } from "@/server/services/athlete-service";
import { RATE_LIMITS } from "@/server/services/rate-limit";
import { enforceRateLimits } from "@/server/security/rate-limiter";
import { formatRetryAfter, zodFieldErrors, type ActionResult } from "@/server/actions/action-result";

const GENERIC_IDENTIFY_ERROR =
  "Não foi possível identificar o atleta. Confira o CPF e a data de nascimento ou faça seu cadastro.";

/** Aceita apenas caminhos internos ("/algo"), evitando open redirect. */
function safeRedirectPath(value: unknown, fallback: string): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) {
    return fallback;
  }
  return value;
}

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

export async function registerAthleteAction(input: unknown): Promise<ActionResult<"CPF_TAKEN">> {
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

  const result = await registerAthlete(athleteRepository, parsed.data, {
    termsVersion: TERMS_VERSION,
    privacyVersion: PRIVACY_VERSION,
  });

  if (!result.ok) {
    if (result.reason === "CPF_TAKEN") {
      return { ok: false, code: "CPF_TAKEN", fieldErrors: { cpf: "Este CPF já possui cadastro." } };
    }
    return { ok: false, fieldErrors: { beltId: "Faixa incompatível com a idade do atleta." } };
  }

  await startAthleteSession(result.athleteId);
  redirect("/meus-dados?cadastro=ok");
}

// -----------------------------------------------------------------------------
// Meus dados
// -----------------------------------------------------------------------------

export async function updateOwnDataAction(input: unknown): Promise<ActionResult> {
  const athleteId = await getAthleteSessionId();
  if (!athleteId) {
    return { ok: false, error: "Sua sessão expirou. Identifique-se novamente." };
  }

  const parsed = athleteSelfUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Corrija os campos destacados.", fieldErrors: zodFieldErrors(parsed.error) };
  }

  const result = await updateAthleteOwnData(athleteRepository, athleteId, parsed.data);
  if (!result.ok) {
    switch (result.reason) {
      case "NOT_FOUND":
        await endAthleteSession();
        return { ok: false, error: "Sua sessão expirou. Identifique-se novamente." };
      case "INVALID_BELT":
        return { ok: false, fieldErrors: { beltId: "Faixa incompatível com a sua idade." } };
      case "INVALID_WEIGHT_CLASS":
        return { ok: false, fieldErrors: { weightClassId: "Peso inválido para a sua categoria." } };
    }
  }

  // Recarrega a rota atual para exibir os dados atualizados.
  refresh();
  return { ok: true };
}
