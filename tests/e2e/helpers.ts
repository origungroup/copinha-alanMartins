import type { Page } from "@playwright/test";
import { buildCpf } from "../../src/lib/cpf";

/** CPF válido e único por execução (evita conflito entre testes/projetos). */
export function uniqueCpf(): string {
  const base = String(Math.floor(100_000_000 + Math.random() * 899_999_999));
  return buildCpf(base);
}

/** Data (AAAA-MM-DD) em 15 de janeiro de N anos atrás. */
export function isoYearsAgo(years: number): string {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - years);
  date.setUTCMonth(0, 15);
  return date.toISOString().slice(0, 10);
}

export const textbox = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });

export async function pickOption(page: Page, label: string, option: string) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

/** Preenche o formulário de cadastro (sem aceitar termos nem enviar). */
export async function fillAthleteRegistration(
  page: Page,
  opts: { cpf: string; birthDate: string; name: string; team?: string },
) {
  await textbox(page, "CPF").fill(opts.cpf);
  await textbox(page, "Data de nascimento").fill(opts.birthDate);
  await textbox(page, "Nome completo").fill(opts.name);
  await page.getByRole("radio", { name: "Masculino" }).click();
  await textbox(page, "E-mail").fill("teste.e2e@exemplo.com.br");
  await textbox(page, "Telefone (com DDD)").fill("11987654321");
  await textbox(page, "Cidade").fill("São Paulo");
  await pickOption(page, "Estado", "SP — São Paulo");
  await textbox(page, "Academia / equipe").fill(opts.team ?? "Equipe Teste");
  await pickOption(page, "Faixa", "Branca");
}

export async function fillGuardian(page: Page) {
  await textbox(page, "Nome do responsável").fill("Maria Teste Responsável");
  await textbox(page, "CPF do responsável").fill(uniqueCpf());
}

export async function acceptTerms(page: Page) {
  await page.getByRole("checkbox", { name: /Li e aceito/ }).click();
}
