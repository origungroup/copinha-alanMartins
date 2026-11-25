import { getExactAge, isMinor } from "@/server/services/age-category";

/** Converte o valor de um input type="date" (AAAA-MM-DD) em Date UTC, ou null se incompleto. */
export function parseDateInput(value: string | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function ageFromDateInput(value: string | undefined, now: Date = new Date()): number | null {
  const date = parseDateInput(value);
  return date ? getExactAge(date, now) : null;
}

export function isMinorFromDateInput(value: string | undefined, now: Date = new Date()): boolean {
  const date = parseDateInput(value);
  return date ? isMinor(date, now) : false;
}

/** Data de hoje no formato AAAA-MM-DD (para o atributo max do input de data). */
export function todayDateInput(): string {
  return new Date().toISOString().slice(0, 10);
}
