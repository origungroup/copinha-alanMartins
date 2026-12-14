import { describe, expect, it } from "vitest";
import { formatCentsForInput, parseBrlToCents } from "@/lib/money";
import { dateToLocalInput, localInputToDate } from "@/lib/datetime";
import { SLUG_PATTERN, slugify } from "@/lib/slug";
import { buildWeightClassesFromLimits, parseWeightLimits } from "@/server/services/weight-class";

describe("money", () => {
  it("converte reais digitados em centavos", () => {
    expect(parseBrlToCents("80")).toBe(8000);
    expect(parseBrlToCents("80,5")).toBe(8050);
    expect(parseBrlToCents("80,50")).toBe(8050);
    expect(parseBrlToCents("R$ 1.234,56")).toBe(123456);
    expect(parseBrlToCents("0,99")).toBe(99);
  });

  it("rejeita formatos inválidos", () => {
    for (const v of ["", "abc", "80,555", "-10", "1,2,3", "12.34"]) {
      expect(parseBrlToCents(v)).toBeNull();
    }
  });

  it("formata centavos para o input", () => {
    expect(formatCentsForInput(8000)).toBe("80,00");
    expect(formatCentsForInput(123456)).toBe("1234,56");
    expect(formatCentsForInput(5)).toBe("0,05");
  });
});

describe("datetime (horário de Brasília)", () => {
  it("converte horário local em UTC (UTC−3)", () => {
    expect(localInputToDate("2027-03-14T09:00")?.toISOString()).toBe("2027-03-14T12:00:00.000Z");
    expect(localInputToDate("2026-12-31T23:59")?.toISOString()).toBe("2027-01-01T02:59:00.000Z");
  });

  it("ida e volta preservam o valor", () => {
    for (const v of ["2027-03-14T09:00", "2026-11-01T00:00", "2027-07-20T18:30"]) {
      const date = localInputToDate(v);
      expect(date && dateToLocalInput(date)).toBe(v);
    }
  });

  it("rejeita datas inválidas", () => {
    expect(localInputToDate("2027-02-30T10:00")).toBeNull();
    expect(localInputToDate("2027-03-14")).toBeNull();
    expect(localInputToDate("2027-03-14T25:00")).toBeNull();
  });
});

describe("slugify", () => {
  it("gera endereços amigáveis", () => {
    expect(slugify("Copinha Alan Martins — 2027!")).toBe("copinha-alan-martins-2027");
    expect(slugify("  Copa São João  ")).toBe("copa-sao-joao");
    expect(SLUG_PATTERN.test(slugify("Copa São João"))).toBe(true);
    expect(SLUG_PATTERN.test("Copa")).toBe(false);
  });
});

describe("geração de faixas de peso", () => {
  it("lê limites com vírgula decimal ou ponto, separados por vírgula/espaço/;", () => {
    expect(parseWeightLimits("18, 21, 24,5")).toEqual([18, 21, 24.5]);
    expect(parseWeightLimits("18;21;24.5")).toEqual([18, 21, 24.5]);
    expect(parseWeightLimits("57,5 64 70")).toEqual([57.5, 64, 70]);
  });

  it("rejeita valores fora de ordem, repetidos ou inválidos", () => {
    expect(parseWeightLimits("21, 18")).toBeNull();
    expect(parseWeightLimits("18, 18")).toBeNull();
    expect(parseWeightLimits("18, abc")).toBeNull();
    expect(parseWeightLimits("")).toBeNull();
    expect(parseWeightLimits("0, 10")).toBeNull();
  });

  it("gera faixas com a última aberta", () => {
    expect(buildWeightClassesFromLimits([18, 21])).toEqual([
      { name: "Até 18kg", minKg: null, maxKg: 18, displayOrder: 1 },
      { name: "18,1kg a 21kg", minKg: 18, maxKg: 21, displayOrder: 2 },
      { name: "Acima de 21kg", minKg: 21, maxKg: null, displayOrder: 3 },
    ]);
  });
});
