/**
 * Valores em reais digitados pelo usuário ↔ centavos (inteiro).
 * Aceita "80", "80,5", "80,50", "1.234,56" e "R$ 80,00".
 */
export function parseBrlToCents(value: string): number | null {
  const cleaned = value.replace(/R\$/i, "").replace(/\s/g, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(cleaned)) return null;
  const [reais = "0", centavos = ""] = cleaned.replace(/\./g, "").split(",");
  const cents = Number(reais) * 100 + Number(centavos.padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** 8000 → "80,00" (para preencher inputs). */
export function formatCentsForInput(cents: number): string {
  const reais = Math.floor(cents / 100);
  const centavos = String(cents % 100).padStart(2, "0");
  return `${reais},${centavos}`;
}
