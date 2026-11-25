import { describe, expect, it } from "vitest";
import {
  buildCheckinFilterOptions,
  filterCheckinEntries,
  groupCheckinEntries,
  normalizeSearchText,
  parseCheckinFilters,
  parseCheckinList,
  type CheckinEntry,
} from "@/server/services/checkin-service";

const BRANCA = { id: "b1", name: "Branca", displayOrder: 1 };
const CINZA = { id: "b2", name: "Cinza", displayOrder: 3 };
const MIRIM = { id: "c1", name: "Mirim (6/7 anos)", displayOrder: 2 };
const PRE = { id: "c0", name: "Pré-Mirim (4/5 anos)", displayOrder: 1 };
const ATE21 = { id: "w1", name: "Até 21kg", displayOrder: 1 };
const ATE24 = { id: "w2", name: "21,1kg a 24kg", displayOrder: 2 };

let seq = 0;
function entry(overrides: Partial<CheckinEntry> & Pick<CheckinEntry, "athleteName">): CheckinEntry {
  seq += 1;
  const belt = overrides.belt ?? BRANCA;
  const ageCategory = overrides.ageCategory ?? MIRIM;
  const weightClass = overrides.weightClass ?? ATE21;
  return {
    registrationNumber: seq,
    team: "Equipe A",
    absolute: false,
    status: "CONFIRMED",
    fightArea: null,
    divisionId: `${belt.id}:${ageCategory.id}:${weightClass.id}`,
    belt,
    ageCategory,
    weightClass,
    ...overrides,
  };
}

const entries: CheckinEntry[] = [
  entry({ athleteName: "Zé Ávila", weightClass: ATE24 }),
  entry({ athleteName: "João Souza", team: "Gracie Barra", status: "PENDING_PAYMENT", absolute: true }),
  entry({ athleteName: "Ana Lima", absolute: true }),
  entry({ athleteName: "Bruno Costa", belt: CINZA }),
  entry({ athleteName: "Caio Martins", ageCategory: PRE }),
];

describe("normalizeSearchText", () => {
  it("remove acentos, caixa e espaços extras", () => {
    expect(normalizeSearchText("  José   ÁVILA ")).toBe("jose avila");
  });
});

describe("filterCheckinEntries", () => {
  it("busca por nome ignorando acentos e maiúsculas, com vários termos", () => {
    expect(filterCheckinEntries(entries, { q: "ze avila" }).map((e) => e.athleteName)).toEqual(["Zé Ávila"]);
    expect(filterCheckinEntries(entries, { q: "JOAO" }).map((e) => e.athleteName)).toEqual(["João Souza"]);
    expect(filterCheckinEntries(entries, { q: "souza joão" })).toHaveLength(1);
  });

  it("filtra por faixa, categoria, peso, academia e absoluto", () => {
    expect(filterCheckinEntries(entries, { beltId: "b2" }).map((e) => e.athleteName)).toEqual(["Bruno Costa"]);
    expect(filterCheckinEntries(entries, { ageCategoryId: "c0" }).map((e) => e.athleteName)).toEqual(["Caio Martins"]);
    expect(filterCheckinEntries(entries, { weightClassId: "w2" }).map((e) => e.athleteName)).toEqual(["Zé Ávila"]);
    expect(filterCheckinEntries(entries, { team: "gracie barra" }).map((e) => e.athleteName)).toEqual(["João Souza"]);
    expect(filterCheckinEntries(entries, { absolute: true })).toHaveLength(2);
  });

  it("inclui inscrições pendentes e confirmadas", () => {
    const statuses = filterCheckinEntries(entries, {}).map((e) => e.status);
    expect(statuses).toContain("PENDING_PAYMENT");
    expect(statuses).toContain("CONFIRMED");
  });
});

describe("groupCheckinEntries", () => {
  it("agrupa por faixa + categoria + peso na ordem de exibição, atletas em ordem alfabética", () => {
    const groups = groupCheckinEntries(entries);
    expect(groups.map((g) => `${g.beltName}|${g.ageCategoryName}|${g.weightClassName}`)).toEqual([
      "Branca|Pré-Mirim (4/5 anos)|Até 21kg",
      "Branca|Mirim (6/7 anos)|Até 21kg",
      "Branca|Mirim (6/7 anos)|21,1kg a 24kg",
      "Cinza|Mirim (6/7 anos)|Até 21kg",
    ]);
    expect(groups[1]?.entries.map((e) => e.athleteName)).toEqual(["Ana Lima", "João Souza"]);
  });

  it("sinaliza grupos com um único atleta", () => {
    const groups = groupCheckinEntries(entries);
    expect(groups.map((g) => g.single)).toEqual([true, false, true, true]);
  });

  it("no absoluto agrupa por faixa + categoria, sem peso", () => {
    const groups = groupCheckinEntries(filterCheckinEntries(entries, { absolute: true }), true);
    expect(groups).toHaveLength(1);
    expect(groups[0]?.weightClassName).toBeNull();
    expect(groups[0]?.entries).toHaveLength(2);
  });
});

describe("buildCheckinFilterOptions", () => {
  it("lista só valores presentes, em ordem", () => {
    const options = buildCheckinFilterOptions(entries);
    expect(options.belts.map((b) => b.name)).toEqual(["Branca", "Cinza"]);
    expect(options.ageCategories.map((c) => c.name)).toEqual(["Pré-Mirim (4/5 anos)", "Mirim (6/7 anos)"]);
    expect(options.teams).toEqual(["Equipe A", "Gracie Barra"]);
  });
});

describe("parâmetros da URL", () => {
  it("lê filtros e ignora vazios (absoluto não é filtro de URL)", () => {
    expect(parseCheckinFilters({ q: " joão ", faixa: "b1", abs: "1", peso: "" })).toEqual({
      q: "joão",
      beltId: "b1",
      ageCategoryId: undefined,
      weightClassId: undefined,
      team: undefined,
    });
  });

  it("aceita as 4 listas: masculino, feminino, absoluto masculino e absoluto feminino", () => {
    expect(parseCheckinList("masculino")).toMatchObject({ sex: "MASCULINO", absolute: false });
    expect(parseCheckinList("feminino")).toMatchObject({ sex: "FEMININO", absolute: false });
    expect(parseCheckinList("absoluto-masculino")).toMatchObject({ sex: "MASCULINO", absolute: true, label: "Absoluto Masculino" });
    expect(parseCheckinList("absoluto-feminino")).toMatchObject({ sex: "FEMININO", absolute: true, label: "Absoluto Feminino" });
    expect(parseCheckinList("outro")).toBeNull();
    expect(parseCheckinList(undefined)).toBeNull();
  });
});
