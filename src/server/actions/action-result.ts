import type { z } from "zod";

/** Resultado padrão das Server Actions consumidas por formulários. */
export type ActionResult<Code extends string = never> =
  | { ok: true }
  | {
      ok: false;
      /** Mensagem geral exibida no topo do formulário. */
      error?: string;
      /** Erros por campo (primeira mensagem de cada campo). */
      fieldErrors?: Record<string, string>;
      code?: Code;
    };

export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !(key in result)) result[key] = issue.message;
  }
  return result;
}

export function formatRetryAfter(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  return minutes <= 1 ? "1 minuto" : `${minutes} minutos`;
}
