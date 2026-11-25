import "server-only";
import { hash, verify } from "@node-rs/argon2";

// Parâmetros recomendados pela OWASP para argon2id (m=19 MiB, t=2, p=1).
const OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    return false;
  }
}

/**
 * Hash de uma senha aleatória, usado para gastar o mesmo tempo de verificação
 * quando o e-mail não existe (evita enumeração de usuários por tempo de resposta).
 */
let dummyHashPromise: Promise<string> | null = null;
export function getDummyHash(): Promise<string> {
  dummyHashPromise ??= hash("dummy-password-for-timing", OPTIONS);
  return dummyHashPromise;
}
