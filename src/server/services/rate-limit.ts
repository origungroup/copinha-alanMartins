/**
 * Rate limit em janela fixa. O armazenamento é injetado (Postgres em produção,
 * memória nos testes), então a regra é testável sem banco.
 */

export interface RateLimitRule {
  /** Máximo de tentativas permitidas dentro da janela. */
  limit: number;
  windowMs: number;
}

export interface RateLimitCounter {
  count: number;
  windowStart: Date;
}

export interface RateLimitStore {
  /** Incrementa o contador da chave, reiniciando-o se a janela expirou. Deve ser atômico. */
  increment(key: string, windowMs: number, now: Date): Promise<RateLimitCounter>;
}

export interface RateLimitCheck {
  key: string;
  rule: RateLimitRule;
}

export type RateLimitResult = { allowed: true } | { allowed: false; retryAfterSeconds: number };

/** Consome uma tentativa em todas as chaves; bloqueia se qualquer uma passar do limite. */
export async function consumeRateLimits(
  store: RateLimitStore,
  checks: readonly RateLimitCheck[],
  now: Date = new Date(),
): Promise<RateLimitResult> {
  let retryAfterMs = 0;
  for (const { key, rule } of checks) {
    const counter = await store.increment(key, rule.windowMs, now);
    if (counter.count > rule.limit) {
      const resetAt = counter.windowStart.getTime() + rule.windowMs;
      retryAfterMs = Math.max(retryAfterMs, resetAt - now.getTime());
    }
  }
  if (retryAfterMs > 0) {
    return { allowed: false, retryAfterSeconds: Math.ceil(retryAfterMs / 1000) };
  }
  return { allowed: true };
}

/** Implementação em memória (testes e desenvolvimento). */
export class MemoryRateLimitStore implements RateLimitStore {
  private readonly counters = new Map<string, RateLimitCounter>();

  async increment(key: string, windowMs: number, now: Date): Promise<RateLimitCounter> {
    const current = this.counters.get(key);
    const expired = !current || now.getTime() - current.windowStart.getTime() >= windowMs;
    const next: RateLimitCounter = expired
      ? { count: 1, windowStart: now }
      : { count: current.count + 1, windowStart: current.windowStart };
    this.counters.set(key, next);
    return next;
  }
}

const MINUTE = 60 * 1000;

/** Limites usados pelas rotas públicas. */
export const RATE_LIMITS = {
  identifyByCpf: { limit: 5, windowMs: 15 * MINUTE },
  identifyByIp: { limit: 20, windowMs: 15 * MINUTE },
  registerByIp: { limit: 10, windowMs: 60 * MINUTE },
  eventRegistrationByAthlete: { limit: 10, windowMs: 60 * MINUTE },
} as const satisfies Record<string, RateLimitRule>;
