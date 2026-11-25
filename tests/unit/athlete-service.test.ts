import { beforeEach, describe, expect, it } from "vitest";
import {
  buildProfileChange,
  getWeightClassOptions,
  identifyAthlete,
  registerAthlete,
  updateAthleteProfile,
  type AthleteServiceDeps,
} from "@/server/services/athlete-service";
import type { AthleteProfileUpdateData, AthleteRegistrationData } from "@/lib/validation/athlete";
import {
  createFakeAthleteDeps,
  createFakeState,
  d,
  KID_CPF,
  KID_DATA,
  kidRecord,
  LEGAL,
  NOW,
  type FakeState,
} from "./fixtures";

const kidRegistration: AthleteRegistrationData = { cpf: KID_CPF, ...KID_DATA, beltId: "cinza" };

let state: FakeState;
let deps: AthleteServiceDeps;

beforeEach(() => {
  state = createFakeState();
  deps = createFakeAthleteDeps(state);
});

describe("registerAthlete", () => {
  it("cadastra atleta com faixa compatível", async () => {
    expect(await registerAthlete(deps, kidRegistration, LEGAL, NOW)).toEqual({ ok: true, athleteId: "a1" });
  });

  it("bloqueia CPF já cadastrado", async () => {
    await registerAthlete(deps, kidRegistration, LEGAL, NOW);
    expect(await registerAthlete(deps, kidRegistration, LEGAL, NOW)).toEqual({ ok: false, reason: "CPF_TAKEN" });
  });

  it("trata conflito de CPF por concorrência como CPF já cadastrado", async () => {
    state.raceOnCreate = true;
    expect(await registerAthlete(deps, kidRegistration, LEGAL, NOW)).toEqual({ ok: false, reason: "CPF_TAKEN" });
  });

  it("rejeita faixa adulta para criança, faixa inativa ou inexistente", async () => {
    for (const beltId of ["azul", "antiga", "inexistente"]) {
      expect(await registerAthlete(deps, { ...kidRegistration, beltId }, LEGAL, NOW)).toEqual({
        ok: false,
        reason: "INVALID_BELT",
      });
    }
  });

  it("rejeita responsável com o mesmo CPF do atleta", async () => {
    expect(await registerAthlete(deps, { ...kidRegistration, guardianCpf: KID_CPF }, LEGAL, NOW)).toEqual({
      ok: false,
      reason: "INVALID_GUARDIAN",
    });
  });
});

describe("identifyAthlete", () => {
  beforeEach(async () => {
    await registerAthlete(deps, kidRegistration, LEGAL, NOW);
  });

  it("identifica quando CPF e nascimento conferem (ignora horário)", async () => {
    expect(await identifyAthlete(deps, KID_CPF, new Date("2020-05-10T15:30:00.000Z"))).toBe("a1");
  });

  it("retorna null para data errada ou CPF inexistente", async () => {
    expect(await identifyAthlete(deps, KID_CPF, d("2020-05-11"))).toBeNull();
    expect(await identifyAthlete(deps, "11144477735", KID_DATA.birthDate)).toBeNull();
  });
});

describe("getWeightClassOptions", () => {
  it("retorna null sem evento de referência", async () => {
    expect(await getWeightClassOptions(deps, { birthDate: d("2020-05-10"), sex: "MASCULINO", eventId: null })).toBeNull();
  });

  it("lista só as faixas do evento compatíveis com sexo e categoria", async () => {
    const result = await getWeightClassOptions(deps, { birthDate: d("2020-05-10"), sex: "MASCULINO", eventId: "ev1" });
    expect(result?.options.map((o) => o.id)).toEqual(["m-21", "m-24"]);
  });
});

describe("buildProfileChange", () => {
  it("detecta alterações, gera antes/depois e não expõe o CPF do responsável", () => {
    const change = buildProfileChange(kidRecord(), { ...KID_DATA, city: "Campinas" }, "m-21", LEGAL);
    expect(change.changed).toBe(true);
    expect(change.before.city).toBe("São Paulo");
    expect(change.after.city).toBe("Campinas");
    expect(change.after.birthDate).toBe("2020-05-10");
    expect(change.after.guardianCpf).not.toContain("11144477735");
    expect(change.consent).toBeNull();
  });

  it("sem alterações → changed = false", () => {
    expect(buildProfileChange(kidRecord(), KID_DATA, "m-21", LEGAL).changed).toBe(false);
  });

  it("responsável alterado gera novo consentimento com as versões vigentes", () => {
    const change = buildProfileChange(kidRecord(), { ...KID_DATA, guardianName: "João Silva" }, "m-21", LEGAL);
    expect(change.consent).toEqual({ ...LEGAL, guardianName: "João Silva", guardianCpf: "11144477735" });
  });
});

describe("updateAthleteProfile", () => {
  const input = (overrides: Partial<AthleteProfileUpdateData> = {}): AthleteProfileUpdateData => ({
    ...KID_DATA,
    weightClassId: "m-21",
    ...overrides,
  });

  beforeEach(() => {
    state.athletes.set("a1", kidRecord());
  });

  it("atualiza todos os dados (exceto CPF) e o peso", async () => {
    const result = await updateAthleteProfile(
      deps,
      "a1",
      input({ email: "novo@exemplo.com.br", team: "Nova Equipe", weightClassId: "m-24" }),
      LEGAL,
      NOW,
    );
    expect(result).toEqual({ ok: true, weightCleared: false });
    expect(state.saved).toHaveLength(1);
    expect(state.saved[0]?.change.fields).toMatchObject({
      email: "novo@exemplo.com.br",
      team: "Nova Equipe",
      currentWeightClassId: "m-24",
    });
  });

  it("não grava nada quando não há alteração", async () => {
    await updateAthleteProfile(deps, "a1", input(), LEGAL, NOW);
    expect(state.saved).toHaveLength(0);
  });

  it("mudança de sexo limpa o peso incompatível", async () => {
    const result = await updateAthleteProfile(deps, "a1", input({ sex: "FEMININO", weightClassId: null }), LEGAL, NOW);
    expect(result).toEqual({ ok: true, weightCleared: true });
    expect(state.saved[0]?.change.fields.currentWeightClassId).toBeNull();
  });

  it("rejeita peso de outra categoria/sexo", async () => {
    for (const weightClassId of ["f-21", "i-24", "inexistente"]) {
      expect(await updateAthleteProfile(deps, "a1", input({ weightClassId }), LEGAL, NOW)).toEqual({
        ok: false,
        reason: "INVALID_WEIGHT_CLASS",
      });
    }
  });

  it("não permite escolher peso antes da primeira inscrição", async () => {
    state.athletes.set("a1", kidRecord({ currentWeightClassId: null, currentWeightClassEventId: null }));
    expect(await updateAthleteProfile(deps, "a1", input({ weightClassId: "m-21" }), LEGAL, NOW)).toEqual({
      ok: false,
      reason: "INVALID_WEIGHT_CLASS",
    });
  });

  it("rejeita faixa incompatível com a (nova) idade", async () => {
    expect(await updateAthleteProfile(deps, "a1", input({ beltId: "azul" }), LEGAL, NOW)).toEqual({
      ok: false,
      reason: "INVALID_BELT",
    });
  });

  it("retorna NOT_FOUND para atleta inexistente", async () => {
    expect(await updateAthleteProfile(deps, "x", input(), LEGAL, NOW)).toEqual({ ok: false, reason: "NOT_FOUND" });
  });
});
