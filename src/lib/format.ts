/** Formatação de valores para a interface (pt-BR). */

const currencyFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatCurrencyFromCents(cents: number): string {
  return currencyFormatter.format(cents / 100);
}

const weightFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});

/** 21 → "21,000 kg" (formato usado na checagem). */
export function formatWeightKg(kg: number): string {
  return `${weightFormatter.format(kg)} kg`;
}

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC" });

/**
 * Formata uma data "pura" (sem horário, ex.: data de nascimento) armazenada como meia-noite UTC.
 */
export function formatDateOnly(date: Date): string {
  return dateFormatter.format(date);
}

const dateTimeFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});

export function formatDateTime(date: Date): string {
  return dateTimeFormatter.format(date);
}
