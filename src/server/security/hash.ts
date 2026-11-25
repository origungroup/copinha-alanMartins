import "server-only";
import { createHmac } from "node:crypto";
import { getAthleteSessionSecret } from "@/server/env";

/**
 * HMAC de um identificador sensível (ex.: CPF) para usar como chave de rate limit
 * ou em logs, sem guardar o valor original.
 */
export function hashIdentifier(scope: string, value: string): string {
  return createHmac("sha256", getAthleteSessionSecret()).update(`${scope}:${value}`).digest("hex").slice(0, 40);
}
