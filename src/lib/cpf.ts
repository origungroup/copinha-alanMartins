/**
 * Utilitários de CPF.
 * O CPF é sempre persistido somente com dígitos (11 caracteres).
 */

export function normalizeCpf(value: string): string {
  return value.replace(/\D/g, "");
}

function checkDigit(digits: readonly number[], weightStart: number): number {
  const sum = digits.reduce((acc, digit, index) => acc + digit * (weightStart - index), 0);
  const rest = (sum * 10) % 11;
  return rest === 10 ? 0 : rest;
}

/** Valida formato e dígitos verificadores. Aceita valor com ou sem máscara. */
export function isValidCpf(value: string): boolean {
  const cpf = normalizeCpf(value);
  if (cpf.length !== 11) return false;
  // Sequências repetidas (000.000.000-00, 111...) passam no cálculo, mas são inválidas.
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  const digits = cpf.split("").map(Number);
  const first = checkDigit(digits.slice(0, 9), 10);
  const second = checkDigit(digits.slice(0, 10), 11);
  return first === digits[9] && second === digits[10];
}

/** Formata como 000.000.000-00. Valores parciais são formatados progressivamente (uso em máscara de input). */
export function formatCpf(value: string): string {
  const d = normalizeCpf(value).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Versão mascarada para logs/telas administrativas: ***.456.789-** */
export function maskCpf(value: string): string {
  const d = normalizeCpf(value);
  if (d.length !== 11) return "***.***.***-**";
  return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
}

/**
 * Completa 9 dígitos-base com os dígitos verificadores.
 * Usado pelo seed e por testes para gerar CPFs válidos.
 */
export function buildCpf(base: string): string {
  const baseDigits = normalizeCpf(base);
  if (baseDigits.length !== 9) {
    throw new Error("A base do CPF deve ter exatamente 9 dígitos.");
  }
  const digits = baseDigits.split("").map(Number);
  const first = checkDigit(digits, 10);
  const second = checkDigit([...digits, first], 11);
  return `${baseDigits}${first}${second}`;
}
