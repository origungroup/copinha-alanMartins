import { describe, expect, it } from "vitest";
import {
  buildWeightClassName,
  filterCompatibleWeightClasses,
  findWeightClassForWeight,
  type WeightClassRange,
} from "@/server/services/weight-class";

const classes: WeightClassRange[] = [
  { id: "m2", name: "18,1kg a 21kg", sex: "MASCULINO", ageCategoryId: "mirim", minKg: 18, maxKg: 21, displayOrder: 2 },
  { id: "m1", name: "Até 18kg", sex: "MASCULINO", ageCategoryId: "mirim", minKg: null, maxKg: 18, displayOrder: 1 },
  { id: "m3", name: "Acima de 21kg", sex: "MASCULINO", ageCategoryId: "mirim", minKg: 21, maxKg: null, displayOrder: 3 },
  { id: "f1", name: "Até 18kg", sex: "FEMININO", ageCategoryId: "mirim", minKg: null, maxKg: 18, displayOrder: 1 },
  { id: "i1", name: "Até 24kg", sex: "MASCULINO", ageCategoryId: "infantil", minKg: null, maxKg: 24, displayOrder: 1 },
];

describe("filterCompatibleWeightClasses", () => {
  it("filtra por sexo e categoria de idade, ordenando por displayOrder", () => {
    const result = filterCompatibleWeightClasses(classes, "MASCULINO", "mirim");
    expect(result.map((w) => w.id)).toEqual(["m1", "m2", "m3"]);
  });

  it("não mistura sexos", () => {
    expect(filterCompatibleWeightClasses(classes, "FEMININO", "mirim").map((w) => w.id)).toEqual(["f1"]);
  });
});

describe("findWeightClassForWeight", () => {
  const compatible = filterCompatibleWeightClasses(classes, "MASCULINO", "mirim");

  it("limite superior é inclusivo e o inferior exclusivo", () => {
    expect(findWeightClassForWeight(compatible, 18)?.id).toBe("m1");
    expect(findWeightClassForWeight(compatible, 18.05)?.id).toBe("m2");
    expect(findWeightClassForWeight(compatible, 21)?.id).toBe("m2");
    expect(findWeightClassForWeight(compatible, 21.001)?.id).toBe("m3");
    expect(findWeightClassForWeight(compatible, 80)?.id).toBe("m3");
  });

  it("retorna null quando não há faixa compatível", () => {
    expect(findWeightClassForWeight([], 20)).toBeNull();
  });
});

describe("buildWeightClassName", () => {
  it("gera nomes legíveis em pt-BR", () => {
    expect(buildWeightClassName(null, 18)).toBe("Até 18kg");
    expect(buildWeightClassName(18, 21)).toBe("18,1kg a 21kg");
    expect(buildWeightClassName(57.5, 64)).toBe("57,6kg a 64kg");
    expect(buildWeightClassName(30, null)).toBe("Acima de 30kg");
    expect(buildWeightClassName(null, null)).toBe("Peso livre");
  });
});
