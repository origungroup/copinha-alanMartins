import "server-only";
import { headers } from "next/headers";

/**
 * IP do cliente a partir dos cabeçalhos do proxy reverso.
 * Em produção, garanta que o proxy (Vercel, Nginx…) sobrescreve x-forwarded-for.
 */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || h.get("x-real-ip")?.trim() || "unknown";
}
