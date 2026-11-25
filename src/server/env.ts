import "server-only";

/** Lê variáveis de ambiente obrigatórias com erro claro. */
function required(name: string, minLength = 1): string {
  const value = process.env[name];
  if (!value || value.length < minLength) {
    throw new Error(
      `Variável de ambiente ${name} ausente ou curta demais (mínimo ${minLength} caracteres). Veja .env.example.`,
    );
  }
  return value;
}

export function getAthleteSessionSecret(): string {
  return required("ATHLETE_SESSION_SECRET", 32);
}
