"use server";

import { redirect } from "next/navigation";
import { PRIVACY_VERSION, TERMS_VERSION } from "@/config/legal";
import { eventRegistrationSchema } from "@/lib/validation/athlete";
import { getAthleteSessionId } from "@/server/auth/athlete-session";
import { db } from "@/server/db";
import { registrationRepository } from "@/server/repositories/registration-repository";
import { enforceRateLimits } from "@/server/security/rate-limiter";
import { RATE_LIMITS } from "@/server/services/rate-limit";
import { createEventRegistration } from "@/server/services/registration-service";
import {
  athleteDataProblemErrors,
  formatRetryAfter,
  SESSION_EXPIRED_MESSAGE,
  zodFieldErrors,
  type ActionResult,
} from "@/server/actions/action-result";

/** Confirma a inscrição do atleta identificado no evento e redireciona para a confirmação. */
export async function createRegistrationAction(
  eventSlug: unknown,
  input: unknown,
): Promise<ActionResult<"ALREADY_REGISTERED" | "CLOSED">> {
  const athleteId = await getAthleteSessionId();
  if (!athleteId) return { ok: false, error: SESSION_EXPIRED_MESSAGE };

  if (typeof eventSlug !== "string") return { ok: false, error: "Evento inválido." };
  const event = await db.event.findUnique({ where: { slug: eventSlug }, select: { id: true } });
  if (!event) return { ok: false, error: "Evento não encontrado." };

  const parsed = eventRegistrationSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Corrija os campos destacados.", fieldErrors: zodFieldErrors(parsed.error) };
  }

  const limit = await enforceRateLimits([
    { key: `event-registration:athlete:${athleteId}`, rule: RATE_LIMITS.eventRegistrationByAthlete },
  ]);
  if (!limit.allowed) {
    return {
      ok: false,
      error: `Muitas tentativas. Aguarde ${formatRetryAfter(limit.retryAfterSeconds)} e tente novamente.`,
    };
  }

  const result = await createEventRegistration(
    registrationRepository,
    { eventId: event.id, athleteId, input: parsed.data },
    { termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION },
  );

  if (!result.ok) {
    switch (result.reason) {
      case "ATHLETE_NOT_FOUND":
        return { ok: false, error: SESSION_EXPIRED_MESSAGE };
      case "EVENT_NOT_FOUND":
        return { ok: false, error: "Evento não encontrado." };
      case "REGISTRATION_CLOSED":
        return { ok: false, code: "CLOSED", error: "As inscrições para este evento estão encerradas." };
      case "ALREADY_REGISTERED":
        return { ok: false, code: "ALREADY_REGISTERED", error: "Você já está inscrito neste evento." };
      case "NO_AGE_CATEGORY":
        return {
          ok: false,
          error: "Não há categoria de idade para este atleta neste evento. Fale com a organização.",
        };
      case "INVALID_WEIGHT_CLASS":
        return { ok: false, fieldErrors: { weightClassId: "Selecione um peso válido para a sua categoria." } };
      case "ABSOLUTE_NOT_OFFERED":
        return { ok: false, fieldErrors: { absolute: "Este evento não tem absoluto." } };
      default:
        return { ok: false, fieldErrors: athleteDataProblemErrors(result.reason) };
    }
  }

  redirect(`/inscricao/${eventSlug}/confirmacao`);
}
