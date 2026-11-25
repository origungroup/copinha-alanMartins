import { describe, expect, it } from "vitest";
import {
  getCompetitionAge,
  isMinor,
  suggestAgeCategory,
  type AgeCategoryRange,
} from "@/server/services/age-category";

const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const categories: AgeCategoryRange[] = [
  { id: "pre", name: "Pré-Mirim (4/5 anos)", minAge: 4, maxAge: 5, displayOrder: 1 },
  { id: "mirim", name: "Mirim (6/7 anos)", minAge: 6, maxAge: 7, displayOrder: 2 },
  { id: "infantil", name: "Infantil (8/9 anos)", minAge: 8, maxAge: 9, displayOrder: 3 },
];

describe("getCompetitionAge", () => {
  it("usa apenas o ano de nascimento, não a data exata", () => {
    const event = d("2027-03-14");
    expect(getCompetitionAge(d("2020-01-01"), event)).toBe(7);
    expect(getCompetitionAge(d("2020-12-31"), event)).toBe(7);
  });
});

describe("suggestAgeCategory", () => {
  const event = d("2027-03-14");

  it("nascido no fim do ano entra na mesma categoria de quem nasceu no início", () => {
    expect(suggestAgeCategory(d("2020-01-01"), event, categories)?.id).toBe("mirim");
    expect(suggestAgeCategory(d("2020-12-31"), event, categories)?.id).toBe("mirim");
  });

  it("respeita os limites inclusivos das faixas", () => {
    expect(suggestAgeCategory(d("2023-06-01"), event, categories)?.id).toBe("pre"); // 4
    expect(suggestAgeCategory(d("2022-06-01"), event, categories)?.id).toBe("pre"); // 5
    expect(suggestAgeCategory(d("2021-06-01"), event, categories)?.id).toBe("mirim"); // 6
    expect(suggestAgeCategory(d("2018-06-01"), event, categories)?.id).toBe("infantil"); // 9
  });

  it("retorna null quando nenhuma categoria se aplica", () => {
    expect(suggestAgeCategory(d("2024-06-01"), event, categories)).toBeNull(); // 3
    expect(suggestAgeCategory(d("2010-06-01"), event, categories)).toBeNull(); // 17
    expect(suggestAgeCategory(d("2020-06-01"), event, [])).toBeNull();
  });

  it("em sobreposição, vence a de menor displayOrder", () => {
    const overlapping: AgeCategoryRange[] = [
      { id: "b", name: "B", minAge: 6, maxAge: 9, displayOrder: 2 },
      { id: "a", name: "A", minAge: 5, maxAge: 7, displayOrder: 1 },
    ];
    expect(suggestAgeCategory(d("2020-06-01"), event, overlapping)?.id).toBe("a");
  });
});

describe("isMinor", () => {
  it("considera a data exata do aniversário", () => {
    const ref = d("2026-11-25");
    expect(isMinor(d("2008-11-25"), ref)).toBe(false); // faz 18 hoje
    expect(isMinor(d("2008-11-26"), ref)).toBe(true); // faz 18 amanhã
    expect(isMinor(d("2015-01-01"), ref)).toBe(true);
    expect(isMinor(d("1990-05-10"), ref)).toBe(false);
  });
});
