import "server-only";
import { db } from "@/server/db";
import type { RateLimitCounter, RateLimitStore } from "@/server/services/rate-limit";

/**
 * Contadores de rate limit no Postgres. O UPSERT com CASE é atômico, então
 * funciona com várias instâncias da aplicação sem precisar de Redis.
 */
export const postgresRateLimitStore: RateLimitStore = {
  async increment(key, windowMs, now) {
    const windowSeconds = windowMs / 1000;
    const rows = await db.$queryRaw<RateLimitCounter[]>`
      INSERT INTO "RateLimitBucket" ("key", "count", "windowStart")
      VALUES (${key}, 1, ${now})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "RateLimitBucket"."windowStart" <= ${now}::timestamp - make_interval(secs => ${windowSeconds})
          THEN 1 ELSE "RateLimitBucket"."count" + 1 END,
        "windowStart" = CASE
          WHEN "RateLimitBucket"."windowStart" <= ${now}::timestamp - make_interval(secs => ${windowSeconds})
          THEN ${now}::timestamp ELSE "RateLimitBucket"."windowStart" END
      RETURNING "count", "windowStart"
    `;
    const row = rows[0];
    if (!row) throw new Error("Falha ao registrar tentativa de rate limit.");
    return { count: Number(row.count), windowStart: row.windowStart };
  },
};
