/**
 * Compatibilidade de faixa × idade.
 * Faixas infantis (cinza, amarela, laranja, verde) vão até 15 anos;
 * faixas adultas (azul em diante) a partir de 16. Branca vale para todos.
 *
 * Módulo puro (sem acesso a banco): pode ser usado no cliente para filtrar o select.
 */

export type BeltAudienceValue = "INFANTIL" | "ADULTO" | "AMBOS";

export const ADULT_BELT_MIN_AGE = 16;

export function isBeltAllowedForAge(audience: BeltAudienceValue, exactAge: number): boolean {
  if (audience === "AMBOS") return true;
  if (audience === "ADULTO") return exactAge >= ADULT_BELT_MIN_AGE;
  return exactAge < ADULT_BELT_MIN_AGE;
}

export function filterBeltsForAge<T extends { audience: BeltAudienceValue }>(
  belts: readonly T[],
  exactAge: number,
): T[] {
  return belts.filter((belt) => isBeltAllowedForAge(belt.audience, exactAge));
}
