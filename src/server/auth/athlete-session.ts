import "server-only";
import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import { getAthleteSessionSecret } from "@/server/env";

/**
 * Sessão do atleta identificado por CPF + data de nascimento.
 * Cookie httpOnly, assinado (HS256), de curta duração, contendo só o id do atleta.
 * Separada da sessão do admin (Auth.js).
 */
const COOKIE_NAME = "copinha_athlete";
const SESSION_TTL_SECONDS = 30 * 60;
const AUDIENCE = "copinha:athlete";

function getKey(): Uint8Array {
  return new TextEncoder().encode(getAthleteSessionSecret());
}

export async function startAthleteSession(athleteId: string): Promise<void> {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(athleteId)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getKey());

  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/** Id do atleta da sessão atual, ou `null` se ausente/expirada/adulterada. */
export async function getAthleteSessionId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getKey(), { audience: AUDIENCE, algorithms: ["HS256"] });
    return payload.sub ?? null;
  } catch {
    return null;
  }
}

export async function endAthleteSession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}
