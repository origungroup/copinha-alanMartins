import { beforeEach, describe, expect, it } from "vitest";
import {
  CpfAlreadyRegisteredError,
  getWeightClassOptions,
  identifyAthlete,
  registerAthlete,
  updateAthleteOwnData,
  type AthleteEditableRecord,
  type AthleteOwnDataChange,
  type AthleteServiceDeps,
  type BeltRecord,
  type EventWeightStructure,
} from "@/server/services/athlete-service";
import type { AthleteRegistrationData } from "@/lib/validation/athlete";

const NOW = new Date("2026-11-25T12:00:00.000Z");
const d = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const LEGAL = { termsVersion: "t1", privacyVersion: "p1" };

const BELTS: BeltRecord[] = [
  { id: "branca", name: "Branca", audience: "AMBOS", active: true },
  { id: "cinza", name: "Cinza", audience: "INFANTIL", active: true },
  { id: "azul", name: "Azul", audience: "ADULTO", active: true },
  { id: "antiga", name: "Antiga", audience: "AMBOS", active: false },
];

const EVENT: EventWeightStructure = {
  eventId: "ev1",
  eventName: "Copinha 2027",
  eventDate: d("2027-03-14"),
  ageCategories: [
    { id: "mirim", name: "Mirim", minAge: 6, maxAge: 7, displayOrder: 1 },
    { id: "infantil", name: "Infantil", minAge: 8, maxAge: 9, displayOrder: 2 },
  ],
  weightClasses: [
    { id: "m-21", name: "Até 21kg", sex: "MASCULINO", ageCategoryId: "mirim", minKg: null, maxKg: 21, displayOrder: 1 },
    { id: "m-24", name: "21,1kg a 24kg", sex: "MASCULINO", ageCategoryId: "mirim", minKg: 21, maxKg: 24, displayOrder: 2 },
    { id: "f-21", name: "Até 21kg", sex: "FEMININO", ageCategoryId: "mirim", minKg: null, maxKg: 21, displayOrder: 1 },
    { id: "i-24", name: "Até 24kg", sex: "MASCULINO", ageCategoryId: "infantil", minKg: null, maxKg: 24, displayOrder: 1 },
  ],
};

interface FakeState {
  athletes: Map<string, AthleteEditableRecord & { cpf: string }>;
  updates: Array<{ id: string; before: AthleteOwnDataChange; after: AthleteOwnDataChange }>;
  raceOnCreate: boolean;
}

function createFakeDeps(state: FakeState): AthleteServiceDeps {
  return {
    async findAthleteIdentityByCpf(cpf) {
      const athlete = [...state.athletes.values()].find((a) => a.cpf === cpf);
      return athlete ? { id: athlete.id, birthDate: athlete.birthDate } : null;
    },
    async findBeltById(id) {
      return BELTS.find((b) => b.id === id) ?? null;
    },
    async createAthlete(data) {
      if (state.raceOnCreate) throw new CpfAlreadyRegisteredError();
      const id = `a${state.athletes.size + 1}`;
      state.athletes.set(id, {
        id,
        cpf: data.cpf,
        fullName: data.fullName,
        beltId: data.beltId,
        birthDate: data.birthDate,
        sex: data.sex,
        currentWeightClassId: null,
        currentWeightClassEventId: null,
      });
      return { id };
    },
    async findAthleteForEdit(id) {
      return state.athletes.get(id) ?? null;
    },
    async findEventWeightStructure(eventId) {
      return eventId === EVENT.eventId ? EVENT : null;
    },
    async updateAthleteOwnData(id, before, after) {
      state.updates.push({ id, before, after });
    },
  };
}

const kidData: AthleteRegistrationData = {
  cpf: "52998224725",
  fullName: "Arthur Silva Santos",
  email: "arthur@exemplo.com.br",
  phone: "11987654321",
  city: "São Paulo",
  state: "SP",
  birthDate: d("2020-05-10"),
  sex: "MASCULINO",
  team: "Equipe Alan Martins",
  beltId: "cinza",
  guardianName: "Maria Silva",
  guardianCpf: "11144477735",
};

let state: FakeState;
let deps: AthleteServiceDeps;

beforeEach(() => {
  state = { athletes: new Map(), updates: [], raceOnCreate: false };
  deps = createFakeDeps(state);
});

describe("registerAthlete", () => {
  it("cadastra atleta com faixa compatível", async () => {
    const result = await registerAthlete(deps, kidData, LEGAL, NOW);
    expect(result).toEqual({ ok: true, athleteId: "a1" });
  });

  it("bloqueia CPF já cadastrado", async () => {
    await registerAthlete(deps, kidData, LEGAL, NOW);
    expect(await registerAthlete(deps, kidData, LEGAL, NOW)).toEqual({ ok: false, reason: "CPF_TAKEN" });
  });

  it("trata conflito de CPF por concorrência como CPF já cadastrado", async () => {
    state.raceOnCreate = true;
    expect(await registerAthlete(deps, kidData, LEGAL, NOW)).toEqual({ ok: false, reason: "CPF_TAKEN" });
  });

  it("rejeita faixa adulta para criança e faixa inativa", async () => {
    expect(await registerAthlete(deps, { ...kidData, beltId: "azul" }, LEGAL, NOW)).toEqual({
      ok: false,
      reason: "INVALID_BELT",
    });
    expect(await registerAthlete(deps, { ...kidData, beltId: "antiga" }, LEGAL, NOW)).toEqual({
      ok: false,
      reason: "INVALID_BELT",
    });
    expect(await registerAthlete(deps, { ...kidData, beltId: "inexistente" }, LEGAL, NOW)).toEqual({
      ok: false,
      reason: "INVALID_BELT",
    });
  });
});

describe("identifyAthlete", () => {
  beforeEach(async () => {
    await registerAthlete(deps, kidData, LEGAL, NOW);
  });

  it("identifica quando CPF e nascimento conferem (ignora horário)", async () => {
    expect(await identifyAthlete(deps, kidData.cpf, new Date("2020-05-10T15:30:00.000Z"))).toBe("a1");
  });

  it("retorna null para data errada ou CPF inexistente", async () => {
    expect(await identifyAthlete(deps, kidData.cpf, d("2020-05-11"))).toBeNull();
    expect(await identifyAthlete(deps, "11144477735", kidData.birthDate)).toBeNull();
  });
});

describe("getWeightClassOptions", () => {
  it("retorna null quando o atleta ainda não tem peso", async () => {
    expect(
      await getWeightClassOptions(deps, { birthDate: d("2020-05-10"), sex: "MASCULINO", currentWeightClassEventId: null }),
    ).toBeNull();
  });

  it("lista só as faixas do mesmo evento, sexo e categoria de idade", async () => {
    const result = await getWeightClassOptions(deps, {
      birthDate: d("2020-05-10"), // 7 anos em 2027 → Mirim
      sex: "MASCULINO",
      currentWeightClassEventId: "ev1",
    });
    expect(result).toEqual({
      eventName: "Copinha 2027",
      options: [
        { id: "m-21", name: "Até 21kg" },
        { id: "m-24", name: "21,1kg a 24kg" },
      ],
    });
  });
});

describe("updateAthleteOwnData", () => {
  function seedAthlete(overrides: Partial<AthleteEditableRecord> = {}) {
    state.athletes.set("a1", {
      id: "a1",
      cpf: kidData.cpf,
      fullName: "Arthur Silva Santos",
      beltId: "branca",
      birthDate: d("2020-05-10"),
      sex: "MASCULINO",
      currentWeightClassId: "m-21",
      currentWeightClassEventId: "ev1",
      ...overrides,
    });
  }

  it("atualiza nome, faixa e peso registrando antes/depois", async () => {
    seedAthlete();
    const result = await updateAthleteOwnData(
      deps,
      "a1",
      { fullName: "Arthur S. Santos", beltId: "cinza", weightClassId: "m-24" },
      NOW,
    );
    expect(result).toEqual({ ok: true });
    expect(state.updates).toEqual([
      {
        id: "a1",
        before: { fullName: "Arthur Silva Santos", beltId: "branca", currentWeightClassId: "m-21" },
        after: { fullName: "Arthur S. Santos", beltId: "cinza", currentWeightClassId: "m-24" },
      },
    ]);
  });

  it("não grava nada quando não há alteração", async () => {
    seedAthlete();
    await updateAthleteOwnData(deps, "a1", { fullName: "Arthur Silva Santos", beltId: "branca", weightClassId: "m-21" }, NOW);
    expect(state.updates).toHaveLength(0);
  });

  it("rejeita faixa de peso de outro sexo/categoria", async () => {
    seedAthlete();
    for (const weightClassId of ["f-21", "i-24", "inexistente"]) {
      expect(
        await updateAthleteOwnData(deps, "a1", { fullName: "Arthur Silva Santos", beltId: "branca", weightClassId }, NOW),
      ).toEqual({ ok: false, reason: "INVALID_WEIGHT_CLASS" });
    }
  });

  it("não permite definir peso antes da primeira inscrição", async () => {
    seedAthlete({ currentWeightClassId: null, currentWeightClassEventId: null });
    expect(
      await updateAthleteOwnData(deps, "a1", { fullName: "Arthur Silva Santos", beltId: "branca", weightClassId: "m-21" }, NOW),
    ).toEqual({ ok: false, reason: "INVALID_WEIGHT_CLASS" });
  });

  it("rejeita faixa incompatível com a idade", async () => {
    seedAthlete();
    expect(
      await updateAthleteOwnData(deps, "a1", { fullName: "Arthur Silva Santos", beltId: "azul", weightClassId: "m-21" }, NOW),
    ).toEqual({ ok: false, reason: "INVALID_BELT" });
  });

  it("retorna NOT_FOUND para atleta inexistente", async () => {
    expect(
      await updateAthleteOwnData(deps, "x", { fullName: "A B", beltId: "branca", weightClassId: null }, NOW),
    ).toEqual({ ok: false, reason: "NOT_FOUND" });
  });
});
