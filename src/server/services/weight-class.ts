/**
 * Regra de negócio 2: o select de peso mostra somente faixas compatíveis
 * com sexo + categoria de idade do atleta.
 */

export type SexValue = "MASCULINO" | "FEMININO";

export interface WeightClassRange {
  id: string;
  name: string;
  sex: SexValue;
  ageCategoryId: string;
  /** Limite inferior exclusivo; null = sem limite. */
  minKg: number | null;
  /** Limite superior inclusivo; null = sem limite. */
  maxKg: number | null;
  displayOrder: number;
}

export function filterCompatibleWeightClasses<T extends WeightClassRange>(
  weightClasses: readonly T[],
  sex: SexValue,
  ageCategoryId: string,
): T[] {
  return weightClasses
    .filter((w) => w.sex === sex && w.ageCategoryId === ageCategoryId)
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

const kgFormatter = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 3 });

/**
 * Nome padrão de uma faixa de peso a partir dos limites:
 * (null, 18) → "Até 18kg" · (18, 24) → "18,1kg a 24kg" · (30, null) → "Acima de 30kg"
 */
export function buildWeightClassName(minKg: number | null, maxKg: number | null): string {
  if (minKg === null && maxKg === null) return "Peso livre";
  if (minKg === null && maxKg !== null) return `Até ${kgFormatter.format(maxKg)}kg`;
  if (minKg !== null && maxKg === null) return `Acima de ${kgFormatter.format(minKg)}kg`;
  return `${kgFormatter.format((minKg ?? 0) + 0.1)}kg a ${kgFormatter.format(maxKg ?? 0)}kg`;
}

/**
 * Lê limites digitados pelo admin: "18, 21, 24,5" ou "18; 21; 24.5" → [18, 21, 24.5].
 * Vírgula seguida de espaço separa valores; vírgula entre dígitos é decimal.
 * Retorna `null` se algum valor for inválido, se não estiver em ordem crescente ou se houver repetidos.
 */
export function parseWeightLimits(input: string): number[] | null {
  const tokens = input
    .replace(/,(?=\d)/g, ".")
    .split(/[;,\s]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) return null;
  const values = tokens.map(Number);
  if (values.some((v) => !Number.isFinite(v) || v <= 0 || v > 300)) return null;
  for (let i = 1; i < values.length; i++) {
    if ((values[i] ?? 0) <= (values[i - 1] ?? 0)) return null;
  }
  return values;
}

export interface GeneratedWeightClass {
  name: string;
  minKg: number | null;
  maxKg: number | null;
  displayOrder: number;
}

/**
 * Gera as faixas de peso a partir dos limites superiores:
 * [18, 21] → "Até 18kg", "18,1kg a 21kg", "Acima de 21kg".
 */
export function buildWeightClassesFromLimits(limits: readonly number[]): GeneratedWeightClass[] {
  const result: GeneratedWeightClass[] = [];
  let previous: number | null = null;
  for (const max of [...limits, null]) {
    result.push({
      name: buildWeightClassName(previous, max),
      minKg: previous,
      maxKg: max,
      displayOrder: result.length + 1,
    });
    previous = max;
  }
  return result;
}

/** Encontra a faixa de peso para um peso declarado (minKg < peso ≤ maxKg). */
export function findWeightClassForWeight<T extends WeightClassRange>(
  compatible: readonly T[],
  weightKg: number,
): T | null {
  return (
    compatible.find(
      (w) => (w.minKg === null || weightKg > w.minKg) && (w.maxKg === null || weightKg <= w.maxKg),
    ) ?? null
  );
}
