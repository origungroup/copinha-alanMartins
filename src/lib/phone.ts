/**
 * Utilitários de telefone brasileiro (fixo 10 dígitos / celular 11 dígitos, com DDD).
 * Persistido somente com dígitos.
 */

export function normalizePhone(value: string): string {
  let digits = value.replace(/\D/g, "");
  // Remove o código do país quando informado (+55).
  if (digits.length > 11 && digits.startsWith("55")) {
    digits = digits.slice(2);
  }
  return digits;
}

export function isValidPhone(value: string): boolean {
  const d = normalizePhone(value);
  if (d.length !== 10 && d.length !== 11) return false;
  // DDD não começa com 0.
  if (d.startsWith("0")) return false;
  // Celular (11 dígitos) começa com 9 após o DDD.
  if (d.length === 11 && d[2] !== "9") return false;
  return true;
}

/** Formata como (11) 98765-4321 ou (11) 3456-7890; valores parciais são formatados progressivamente. */
export function formatPhone(value: string): string {
  const d = normalizePhone(value).slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  const ddd = d.slice(0, 2);
  const rest = d.slice(2);
  if (rest.length <= 4) return `(${ddd}) ${rest}`;
  if (d.length <= 10) return `(${ddd}) ${rest.slice(0, 4)}-${rest.slice(4)}`;
  return `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`;
}
