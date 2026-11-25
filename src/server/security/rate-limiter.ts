import "server-only";
import { postgresRateLimitStore } from "@/server/repositories/rate-limit-repository";
import { consumeRateLimits, type RateLimitCheck, type RateLimitResult } from "@/server/services/rate-limit";

/**
 * Aplica os limites usando o Postgres.
 * `RATE_LIMIT_DISABLED=true` desliga a checagem SOMENTE fora de produção (usado nos testes E2E).
 */
export async function enforceRateLimits(checks: readonly RateLimitCheck[]): Promise<RateLimitResult> {
  if (process.env.NODE_ENV !== "production" && process.env.RATE_LIMIT_DISABLED === "true") {
    return { allowed: true };
  }
  return consumeRateLimits(postgresRateLimitStore, checks);
}
