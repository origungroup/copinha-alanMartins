/**
 * Regra de negócio 1: a categoria de idade é calculada pelo ANO de nascimento
 * em relação ao ano do evento (padrão das federações) — não pela data exata.
 * Ex.: evento em 2027, nascido em qualquer dia de 2020 → "idade de competição" 7.
 */

export interface AgeCategoryRange {
  id: string;
  name: string;
  minAge: number;
  maxAge: number;
  displayOrder: number;
}

/** Idade de competição = ano do evento − ano de nascimento (ambos em UTC). */
export function getCompetitionAge(birthDate: Date, eventDate: Date): number {
  return eventDate.getUTCFullYear() - birthDate.getUTCFullYear();
}

/**
 * Retorna a categoria cuja faixa [minAge, maxAge] contém a idade de competição.
 * Se houver sobreposição (configuração inconsistente), vence a de menor displayOrder.
 * Retorna `null` quando nenhuma categoria se aplica — o admin decide manualmente.
 */
export function suggestAgeCategory<T extends AgeCategoryRange>(
  birthDate: Date,
  eventDate: Date,
  categories: readonly T[],
): T | null {
  const age = getCompetitionAge(birthDate, eventDate);
  const matches = categories
    .filter((c) => age >= c.minAge && age <= c.maxAge)
    .sort((a, b) => a.displayOrder - b.displayOrder);
  return matches[0] ?? null;
}

/** Idade exata (considera dia e mês) na data de referência. */
export function getExactAge(birthDate: Date, referenceDate: Date): number {
  const years = referenceDate.getUTCFullYear() - birthDate.getUTCFullYear();
  const hadBirthday =
    referenceDate.getUTCMonth() > birthDate.getUTCMonth() ||
    (referenceDate.getUTCMonth() === birthDate.getUTCMonth() &&
      referenceDate.getUTCDate() >= birthDate.getUTCDate());
  return hadBirthday ? years : years - 1;
}

/**
 * Atleta é menor de idade na data de referência (data exata, usado para LGPD/responsável legal).
 */
export function isMinor(birthDate: Date, referenceDate: Date): boolean {
  return getExactAge(birthDate, referenceDate) < 18;
}

/** Compara apenas a data (AAAA-MM-DD, UTC), ignorando horário. */
export function isSameDateOnly(a: Date, b: Date): boolean {
  return a.toISOString().slice(0, 10) === b.toISOString().slice(0, 10);
}
