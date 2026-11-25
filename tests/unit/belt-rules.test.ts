import { describe, expect, it } from "vitest";
import { filterBeltsForAge, isBeltAllowedForAge } from "@/server/services/belt-rules";

describe("isBeltAllowedForAge", () => {
  it("branca vale para qualquer idade", () => {
    expect(isBeltAllowedForAge("AMBOS", 4)).toBe(true);
    expect(isBeltAllowedForAge("AMBOS", 40)).toBe(true);
  });

  it("faixas infantis só até 15 anos", () => {
    expect(isBeltAllowedForAge("INFANTIL", 15)).toBe(true);
    expect(isBeltAllowedForAge("INFANTIL", 16)).toBe(false);
  });

  it("faixas adultas a partir de 16 anos", () => {
    expect(isBeltAllowedForAge("ADULTO", 15)).toBe(false);
    expect(isBeltAllowedForAge("ADULTO", 16)).toBe(true);
  });
});

describe("filterBeltsForAge", () => {
  const belts = [
    { id: "branca", audience: "AMBOS" as const },
    { id: "cinza", audience: "INFANTIL" as const },
    { id: "azul", audience: "ADULTO" as const },
  ];

  it("filtra por idade mantendo a ordem", () => {
    expect(filterBeltsForAge(belts, 8).map((b) => b.id)).toEqual(["branca", "cinza"]);
    expect(filterBeltsForAge(belts, 20).map((b) => b.id)).toEqual(["branca", "azul"]);
  });
});
