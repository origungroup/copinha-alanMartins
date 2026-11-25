import { useId } from "react";

/**
 * Gera ids únicos por instância de formulário: `fid("cpf")` → ":r3:-cpf".
 *
 * Necessário porque o Next 16 (Cache Components) mantém rotas visitadas montadas e ocultas
 * (React <Activity>): ids fixos se repetiriam no documento e quebrariam os <label for>.
 */
export function useFieldIds(): (name: string) => string {
  const base = useId();
  return (name: string) => `${base}-${name}`;
}
